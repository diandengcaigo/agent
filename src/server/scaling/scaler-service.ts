/**
 * Scaler Service
 *
 * KEDA-compatible ScalerService that monitors queue depth and worker load
 * to make autoscaling decisions. Designed to be consumed by KEDA's external
 * scaler gRPC adapter as well as the in-process orchestrator.
 *
 * Interface conventions follow the KEDA External Scaler spec so this service
 * can drive a sidecar gRPC scaler with minimal translation.
 */

import { queueService, type QueueName } from '@/server/queue/queue-service'

// ─── Types ──────────────────────────────────────────────────

export interface ScalerMetadata {
  /** Target queue name to monitor. */
  queueName: string
  /** Minimum replicas allowed (default: 1). */
  minReplicas?: number
  /** Maximum replicas allowed (default: 10). */
  maxReplicas?: number
  /** Queue length threshold per replica that triggers a scale-up. */
  scaleUpThreshold?: number
  /** Queue length threshold per replica that triggers a scale-down. */
  scaleDownThreshold?: number
  /** Cooldown period in ms before scaling down (default: 300_000 / 5 min). */
  scaleDownCooldownMs?: number
}

export interface ScaleDecision {
  /** Recommended replica count. */
  desiredReplicas: number
  /** Whether a scaling action is recommended. */
  shouldScale: boolean
  /** Reason for the decision. */
  reason: string
  /** Current queue length at decision time. */
  queueLength: number
  /** Current worker load metric. */
  workerLoad: number
}

// ─── Defaults ────────────────────────────────────────────────

const DEFAULTS = {
  minReplicas: 1,
  maxReplicas: 10,
  scaleUpThreshold: 10,   // scale up when queueLen / replicas > 10
  scaleDownThreshold: 3,  // scale down when queueLen / replicas < 3
  scaleDownCooldownMs: 300_000,
} as const

// ─── ScalerService ──────────────────────────────────────────

export class ScalerService {
  private metadata: ScalerMetadata
  private lastScaleDownAt: number = 0

  constructor(metadata: ScalerMetadata) {
    this.metadata = { ...DEFAULTS, ...metadata }
  }

  /**
   * Get the current queue length from the underlying queue system.
   *
   * In production this connects to BullMQ / Redis; for the POC it returns
   * a synthetic value based on an internal counter (or can be overridden).
   *
   * @returns Promise resolving to the number of items in the queue.
   */
  async getQueueLength(): Promise<number> {
    const { queueName } = this.metadata
    return this.measureQueueLength(queueName)
  }

  /**
   * Pluggable hook for measuring queue length.
   * Override this in test or wire to real queue infra.
   */
  protected async measureQueueLength(_queueName: string): Promise<number> {
    if (!isQueueName(_queueName)) return 0
    const counts = await queueService.getJobCounts(_queueName)
    return this.sumQueueCounts(counts)
  }

  /**
   * Get the current worker load metric.
   *
   * Load is expressed as a ratio (0.0 – 1.0) where 1.0 means fully saturated.
   * In production this would aggregate CPU / memory / inflight-job ratios
   * across the current worker pool.
   *
   * @returns Promise resolving to a load factor between 0 and 1.
   */
  async getWorkerLoad(): Promise<number> {
    return this.measureWorkerLoad()
  }

  /**
   * Pluggable hook for measuring worker load.
   */
  protected async measureWorkerLoad(): Promise<number> {
    if (!isQueueName(this.metadata.queueName)) return 0
    const counts = await queueService.getJobCounts(this.metadata.queueName)
    const active = counts.active ?? 0
    const total = this.sumQueueCounts(counts)
    if (total <= 0) return 0
    return Math.max(0, Math.min(1, active / total))
  }

  /**
   * Determine whether the current replica count should change based on
   * queue depth and worker load.
   *
   * Uses a simple queue-depth-per-replica heuristic:
   *   scale-up   : queueLen / replicas > scaleUpThreshold
   *   scale-down : queueLen / replicas < scaleDownThreshold (with cooldown)
   *
   * KEDA integration: the gRPC external scaler can call this method directly
   * from its `IsActive` / `GetMetricSpec` endpoints.
   *
   * @param replicas - Current number of running worker replicas.
   * @param queueLen - Optional pre-fetched queue length (fetched internally if omitted).
   * @returns A ScaleDecision with the recommendation.
   */
  async shouldScale(replicas: number, queueLen?: number): Promise<ScaleDecision> {
    const queueLength = queueLen ?? (await this.getQueueLength())
    const workerLoad = await this.getWorkerLoad()

    const {
      minReplicas,
      maxReplicas,
      scaleUpThreshold,
      scaleDownThreshold,
      scaleDownCooldownMs,
    } = this.metadata

    const effectiveMin = Math.max(minReplicas ?? DEFAULTS.minReplicas, 1)
    const effectiveMax = maxReplicas ?? DEFAULTS.maxReplicas

    // ── Compute desired replicas ──────────────────────────
    let desiredReplicas: number
    let reason: string

    if (replicas < 1) {
      desiredReplicas = effectiveMin
      reason = `Current replicas (${replicas}) is below minimum (${effectiveMin})`
    } else if (replicas === 0 && queueLength > 0) {
      desiredReplicas = effectiveMin
      reason = `No replicas running but queue has ${queueLength} items`
    } else {
      const loadPerReplica = replicas > 0 ? queueLength / replicas : 0

      if (loadPerReplica > (scaleUpThreshold ?? DEFAULTS.scaleUpThreshold)) {
        // Scale up: load per replica is too high
        desiredReplicas = Math.min(
          Math.ceil(queueLength / (scaleUpThreshold ?? DEFAULTS.scaleUpThreshold)),
          effectiveMax,
        )
        reason = `Queue length (${queueLength}) / replicas (${replicas}) = ${loadPerReplica.toFixed(1)} exceeds scale-up threshold`
      } else if (loadPerReplica < (scaleDownThreshold ?? DEFAULTS.scaleDownThreshold)) {
        // Scale down: load per replica is low, check cooldown
        const now = Date.now()
        const cooldownElapsed = now - this.lastScaleDownAt

        if (cooldownElapsed < (scaleDownCooldownMs ?? DEFAULTS.scaleDownCooldownMs)) {
          desiredReplicas = replicas
          reason = `Scale-down suppressed — cooldown active (${Math.round(cooldownElapsed / 1000)}s / ${(scaleDownCooldownMs ?? DEFAULTS.scaleDownCooldownMs) / 1000}s)`
        } else {
          desiredReplicas = Math.max(
            Math.ceil(queueLength / (scaleDownThreshold ?? DEFAULTS.scaleDownThreshold)),
            effectiveMin,
          )
          this.lastScaleDownAt = now
          reason = `Queue length (${queueLength}) / replicas (${replicas}) = ${loadPerReplica.toFixed(1)} below scale-down threshold`
        }
      } else {
        // Within acceptable range — no change
        desiredReplicas = replicas
        reason = 'Queue load within acceptable range — no scaling action needed'
      }
    }

    // Clamp to [min, max]
    desiredReplicas = Math.min(Math.max(desiredReplicas, effectiveMin), effectiveMax)

    const shouldScale = desiredReplicas !== replicas

    return {
      desiredReplicas,
      shouldScale,
      reason,
      queueLength,
      workerLoad,
    }
  }

  /**
   * Reset the scale-down cooldown timer (useful after manual scaling events).
   */
  resetCooldown(): void {
    this.lastScaleDownAt = 0
  }

  private sumQueueCounts(counts: Record<string, number>): number {
    return (
      (counts.waiting ?? 0) +
      (counts.paused ?? 0) +
      (counts.delayed ?? 0) +
      (counts.prioritized ?? 0) +
      (counts.active ?? 0)
    )
  }
}

const QUEUE_NAMES: ReadonlySet<QueueName> = new Set([
  'agent-run',
  'tool-exec',
  'export-job',
  'webhook-deliver',
])

function isQueueName(value: string): value is QueueName {
  return QUEUE_NAMES.has(value as QueueName)
}

/**
 * WorkerReconciler — 周期性自愈巡检 (Autopilot)
 *
 * 参考 AgentsMesh PodReconciler (60s 巡检)：
 * - 超时未心跳的 worker → 自动标记 offline
 * - 过期 lease → 自动释放
 * - 状态不一致 → 自动修复
 *
 * 启动: WorkerReconciler.start()
 * 停止: WorkerReconciler.stop()
 */

import { and, eq, lt } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { releaseLease } from './worker-registry-service'

const DEFAULT_HEARTBEAT_TIMEOUT_MS = 5 * 60 * 1000   // 5 min
const DEFAULT_LEASE_TIMEOUT_MS  = 35 * 60 * 1000     // 35 min (lease 30min + grace 5min)
const DEFAULT_INTERVAL_MS       = 60_000              // 60s 巡检周期

let _timer: ReturnType<typeof setInterval> | null = null

export const WorkerReconciler = {
  start(intervalMs = DEFAULT_INTERVAL_MS): void {
    if (_timer) return
    _timer = setInterval(() => { void tick() }, intervalMs)
    console.log(`[WorkerReconciler] started (interval=${intervalMs}ms)`)
  },

  stop(): void {
    if (_timer) { clearInterval(_timer); _timer = null }
    console.log('[WorkerReconciler] stopped')
  },
}

async function tick(): Promise<void> {
  const now = Date.now()
  const reconciled = { workers: 0, leases: 0 }

  // 1. 超时 worker → offline
  const staleWorkers = db
    .select({ id: schema.workerNodes.id })
    .from(schema.workerNodes)
    .where(
      and(
        lt(schema.workerNodes.lastHeartbeatAt, now - DEFAULT_HEARTBEAT_TIMEOUT_MS),
        eq(schema.workerNodes.status, 'online'),
      ),
    )
    .all()

  for (const w of staleWorkers) {
    db.update(schema.workerNodes)
      .set({ status: 'offline', currentTaskId: null, updatedAt: now })
      .where(eq(schema.workerNodes.id, w.id))
      .run()
    reconciled.workers++
  }

  // 2. 过期 lease → 自动释放
  const expiredLeases = db
    .select({ id: schema.workerLeases.id })
    .from(schema.workerLeases)
    .where(
      and(
        lt(schema.workerLeases.expiresAt, now - DEFAULT_LEASE_TIMEOUT_MS),
        eq(schema.workerLeases.status, 'active'),
      ),
    )
    .all()

  for (const l of expiredLeases) {
    try {
      await releaseLease(l.id)
      reconciled.leases++
    } catch { /* already released by another reconciler tick */ }
  }

  if (reconciled.workers > 0 || reconciled.leases > 0) {
    console.log(`[WorkerReconciler] tick: ${reconciled.workers} workers offlined, ${reconciled.leases} leases released`)
  }
}

// Auto-start if this module is loaded as side-effect
// (imported in agent-runner.ts bootstrap)

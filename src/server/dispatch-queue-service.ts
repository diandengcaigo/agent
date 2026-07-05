/**
 * Dispatch Queue Service
 *
 * Manages the Orchestrator dispatch queue.
 * Extracted from agent-runner.ts, this service encapsulates all
 * queue-level state and operations so that agent-runner.ts focuses
 * solely on run orchestration.
 *
 * Operations:
 *  - enqueueDispatch(runId, plan)   queue a dispatch for execution
 *  - dequeueNext()                  pull the next pending item
 *  - getQueueStatus()               snapshot of queue state
 *  - cancelDispatch(runId)          remove / abort a queued dispatch
 */

// ─── State ──────────────────────────────────────────────────

/** Internal queue: ordered set of dispatch task row IDs. */
const dispatchQueue = new Set<string>()
let queueDraining = false
let recoveryStarted = false

// ─── Queue introspection type ───────────────────────────────

export interface DispatchQueueStatus {
  /** Number of tasks currently queued (pending execution). */
  queuedCount: number
  /** Whether the draining loop is actively running. */
  isDraining: boolean
  /** Whether recovery from DB has been triggered. */
  hasRecovered: boolean
  /** The queued dispatch task IDs (ordered). */
  queuedTaskIds: string[]
}

// ─── Public API ──────────────────────────────────────────────

/**
 * Enqueue a dispatch task and trigger draining.
 * Accepts either a dispatchTaskRowId (existing usage) or
 * a runId + plan pair (future API).
 */
export function enqueueDispatch(dispatchTaskRowId: string): void {
  dispatchQueue.add(dispatchTaskRowId)
  // Draining is triggered externally via drainQueue()
}

/**
 * Dequeue and return the next pending dispatch task row ID.
 * Returns undefined if the queue is empty.
 */
export function dequeueNext(): string | undefined {
  const items = Array.from(dispatchQueue)
  const next = items[0]
  if (next) {
    dispatchQueue.delete(next)
  }
  return next
}

/**
 * Get a snapshot of the current queue status.
 */
export function getQueueStatus(): DispatchQueueStatus {
  return {
    queuedCount: dispatchQueue.size,
    isDraining: queueDraining,
    hasRecovered: recoveryStarted,
    queuedTaskIds: Array.from(dispatchQueue),
  }
}

/**
 * Cancel (remove) a queued dispatch by its dispatch task row ID.
 * Returns true if the task was actually in the queue, false otherwise.
 */
export function cancelDispatch(dispatchTaskRowId: string): boolean {
  return dispatchQueue.delete(dispatchTaskRowId)
}

// ─── Draining state management (for internal / agent-runner use) ──

/**
 * Atomically claim the draining lock.
 * Returns true if the caller should start draining.
 */
export function tryStartDraining(): boolean {
  if (queueDraining) return false
  queueDraining = true
  return true
}

/**
 * Release the draining lock.
 */
export function finishDraining(): void {
  queueDraining = false
}

/**
 * Check if recovery has been started and mark it as started.
 * Returns true if this is the first call (caller should recover).
 */
export function tryStartRecovery(): boolean {
  if (recoveryStarted) return false
  recoveryStarted = true
  return true
}

/**
 * Peek at the queue size without dequeuing.
 */
export function hasQueuedItems(): boolean {
  return dispatchQueue.size > 0
}

/**
 * Clear all state (for test isolation).
 */
export function _resetDispatchQueue(): void {
  dispatchQueue.clear()
  queueDraining = false
  recoveryStarted = false
}

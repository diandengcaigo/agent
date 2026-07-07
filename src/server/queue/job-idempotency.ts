/**
 * Job Idempotency Guard
 *
 * Prevents duplicate execution by tracking completed jobId + runId + taskId
 * combinations. Already-processed combos return success immediately.
 *
 * POC: Uses an in-memory store. In production, replace with DB-backed
 * persistence (e.g., Drizzle ORM + SQLite/Postgres) for durability.
 */

export interface IdempotencyKey {
  jobId: string
  runId: string
  taskId: string
}

export interface IdempotencyRecord {
  key: IdempotencyKey
  processedAt: Date
  status: 'completed' | 'failed'
}

/** In-memory idempotency store (POC). Map key: "jobId:runId:taskId" */
const idempotencyStore = new Map<string, IdempotencyRecord>()

/**
 * Build a composite key string from an idempotency key.
 */
function compositeKey(key: IdempotencyKey): string {
  return `${key.jobId}:${key.runId}:${key.taskId}`
}

/**
 * Check whether a job has already been processed.
 * Returns the existing record if found, or null if this is a fresh job.
 */
export async function isAlreadyProcessed(key: IdempotencyKey): Promise<IdempotencyRecord | null> {
  const record = idempotencyStore.get(compositeKey(key))
  return record ?? null
}

/**
 * Mark a job as processed so subsequent duplicate submissions are skipped.
 */
export async function markProcessed(
  key: IdempotencyKey,
  status: 'completed' | 'failed' = 'completed',
): Promise<void> {
  idempotencyStore.set(compositeKey(key), {
    key,
    processedAt: new Date(),
    status,
  })
}

/**
 * Build an idempotency key from a BullMQ job.
 */
export function idempotencyKeyFromJob(job: {
  id?: string
  data?: { runId?: string; taskId?: string }
}): IdempotencyKey {
  return {
    jobId: job.id ?? 'unknown',
    runId: job.data?.runId ?? 'unknown',
    taskId: job.data?.taskId ?? 'unknown',
  }
}

/**
 * Get all idempotency records (for inspection / debugging).
 */
export function getAllIdempotencyRecords(): IdempotencyRecord[] {
  return Array.from(idempotencyStore.values())
}

/**
 * Clear the idempotency store (for test isolation).
 */
export function clearIdempotencyStore(): void {
  idempotencyStore.clear()
}

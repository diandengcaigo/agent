/**
 * Dead-Letter Queue Handler
 *
 * Manages failed jobs — records them for recovery and triggers notifications.
 */

export interface FailedJobRecord {
  jobId: string
  queueName: string
  error: string
  failedAt: Date
  attemptsMade: number
  data?: unknown
}

/** In-memory dead-letter store (POC). Replace with DB persistence in production. */
const deadLetterStore: FailedJobRecord[] = []

/**
 * Record a failed job to the Recovery Center (in-memory for POC).
 */
export async function recordFailedJob(record: FailedJobRecord): Promise<void> {
  deadLetterStore.push(record)
  console.warn(`[DeadLetter] Recorded failed job ${record.jobId} on queue ${record.queueName}: ${record.error}`)
}

/**
 * Trigger a notification for a failed job.
 * POC implementation: logs to console. In production, integrate with notification service.
 */
export async function notifyFailure(record: FailedJobRecord): Promise<void> {
  console.warn(
    `[DeadLetter:Notify] Job ${record.jobId} on ${record.queueName} failed after ${record.attemptsMade} attempt(s). Error: ${record.error}`,
  )
}

/**
 * Get all failed jobs from the in-memory dead-letter store.
 */
export function getFailedJobs(): FailedJobRecord[] {
  return [...deadLetterStore]
}

/**
 * Get failed jobs for a specific queue.
 */
export function getFailedJobsForQueue(queueName: string): FailedJobRecord[] {
  return deadLetterStore.filter((r) => r.queueName === queueName)
}

/**
 * Clear the dead-letter store (for test isolation).
 */
export function clearDeadLetterStore(): void {
  deadLetterStore.length = 0
}

/**
 * Process a failed BullMQ job: record it and notify.
 */
export async function handleFailedJob(
  jobId: string,
  queueName: string,
  error: Error | string,
  attemptsMade: number,
  data?: unknown,
): Promise<void> {
  const record: FailedJobRecord = {
    jobId,
    queueName,
    error: typeof error === 'string' ? error : error.message,
    failedAt: new Date(),
    attemptsMade,
    data,
  }

  await recordFailedJob(record)
  await notifyFailure(record)
}

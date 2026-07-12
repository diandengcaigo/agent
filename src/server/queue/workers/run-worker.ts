/**
 * Run Worker
 *
 * BullMQ Worker processor that handles agent-run jobs.
 * Calls the existing agent-runner logic and writes status back.
 */

import type { Job } from 'bullmq'
import { handleFailedJob } from '../dead-letter'
import { idempotencyKeyFromJob, isAlreadyProcessed, markProcessed } from '../job-idempotency'

export interface RunJobData {
  runId: string
  taskId: string
  agentId?: string
  projectId?: string
  payload?: unknown
}

export interface RunJobResult {
  runId: string
  status: 'completed' | 'failed'
  output?: unknown
  error?: string
}

/**
 * Process a run job from the queue.
 *
 * Steps:
 *  1. Check idempotency — skip if already processed
 *  2. Execute the run via agent-runner (simulated in POC)
 *  3. Write status back
 *  4. Handle errors and retries
 */
export async function processRunJob(job: Job<RunJobData>): Promise<RunJobResult> {
  const { runId, taskId } = job.data

  console.log(
    `[RunWorker] Processing job ${job.id} for run ${runId} task ${taskId} (attempt ${job.attemptsMade + 1})`,
  )

  // ── Idempotency check ──────────────────────────────────────
  const idKey = idempotencyKeyFromJob(job)
  const existing = await isAlreadyProcessed(idKey)
  if (existing) {
    console.log(`[RunWorker] Job ${job.id} already processed (${existing.status}), skipping`)
    return {
      runId,
      status: existing.status,
      output: { skipped: true, message: 'Job already processed (idempotency)' },
    }
  }

  try {
    // ── Execute the run ──────────────────────────────────────
    // POC: simulate agent-runner processing
    const result = await executeRun(job.data)

    // ── Mark as completed ────────────────────────────────────
    await markProcessed(idKey, 'completed')

    console.log(`[RunWorker] Job ${job.id} completed successfully for run ${runId}`)
    return {
      runId,
      status: 'completed',
      output: result,
    }
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err))

    // ── Mark as failed for idempotency ────────────────────────
    await markProcessed(idKey, 'failed')

    // ── Dead-letter handling ──────────────────────────────────
    await handleFailedJob(job.id ?? 'unknown', 'agent-run', error, job.attemptsMade + 1, job.data)

    console.error(`[RunWorker] Job ${job.id} failed for run ${runId}: ${error.message}`)
    throw error // Re-throw so BullMQ handles retries
  }
}

/**
 * Execute the run logic.
 *
 * POC: simulates calling into agent-runner.
 * Production: import { runAgent } from '../agent-runner' and call it.
 */
async function executeRun(data: RunJobData): Promise<unknown> {
  // Simulate processing delay
  await new Promise((resolve) => setImmediate(resolve))

  // POC: return a mock result
  // In production, call: return await runAgent(data.runId, data.taskId, data.payload)
  return {
    executed: true,
    runId: data.runId,
    taskId: data.taskId,
    timestamp: new Date().toISOString(),
  }
}

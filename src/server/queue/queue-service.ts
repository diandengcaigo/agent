/**
 * Queue Service
 *
 * Central BullMQ queue management service.
 * Supports 4 queue types:
 *  - agent-run       : agent execution jobs
 *  - tool-exec       : tool execution jobs
 *  - export-job      : export/export jobs
 *  - webhook-deliver : webhook delivery jobs
 */

import { Queue, Worker, type ConnectionOptions, type Job, type JobsOptions } from 'bullmq'
import { processRunJob } from './workers/run-worker'
import { handleFailedJob } from './dead-letter'

/** Supported queue names */
export type QueueName = 'agent-run' | 'tool-exec' | 'export-job' | 'webhook-deliver'

/** Default Redis connection for BullMQ */
const DEFAULT_REDIS: ConnectionOptions = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  db: Number(process.env.REDIS_DB) || 0,
}

/** Map from queue name to its BullMQ Queue instance */
const queues = new Map<QueueName, Queue>()

/** Map from queue name to its BullMQ Worker instance */
const workers = new Map<QueueName, Worker>()

/**
 * Get or create a BullMQ Queue by name.
 */
function getQueue(name: QueueName, connection: ConnectionOptions = DEFAULT_REDIS): Queue {
  let q = queues.get(name)
  if (!q) {
    q = new Queue(name, { connection })
    queues.set(name, q)
  }
  return q
}

/**
 * Queue Service — singleton.
 */
export const queueService = {
  /**
   * Add a job to the specified queue.
   *
   * @param queueName - Target queue
   * @param jobData   - Payload for the job
   * @param opts      - BullMQ job options (jobId for idempotency, delay, etc.)
   * @returns The added job
   */
  async addJob<T = unknown>(
    queueName: QueueName,
    jobData: T,
    opts?: JobsOptions,
  ): Promise<Job<T>> {
    const q = getQueue(queueName)
    return q.add(queueName, jobData, opts)
  },

  /**
   * Get the status of a job by its ID.
   *
   * @param queueName - Queue the job belongs to
   * @param jobId     - Job ID
   * @returns Job state or null if not found
   */
  async getJobStatus(
    queueName: QueueName,
    jobId: string,
  ): Promise<{ state: string; job: Job | null }> {
    const q = getQueue(queueName)
    const job = await q.getJob(jobId)
    if (!job) return { state: 'not-found', job: null }

    const state = await job.getState()
    return { state, job }
  },

  /**
   * Start a Worker for the given queue.
   * Workers are started lazily — call this once at app init for each queue you want to consume.
   */
  startWorker(queueName: QueueName, connection: ConnectionOptions = DEFAULT_REDIS): Worker {
    if (workers.has(queueName)) {
      return workers.get(queueName)!
    }

    const worker = new Worker(
      queueName,
      async (job) => {
        switch (queueName) {
          case 'agent-run':
            return processRunJob(job)
          // TODO: add handlers for tool-exec, export-job, webhook-deliver
          default:
            throw new Error(`No handler registered for queue: ${queueName}`)
        }
      },
      {
        connection,
        concurrency: parseInt(process.env.BULLMQ_CONCURRENCY || '5', 10),
        // Retry strategy: exponential backoff
        settings: {
          backoffStrategy: (attemptsMade: number) => Math.min(attemptsMade * 2000, 30000),
        },
      },
    )

    worker.on('failed', async (job, err) => {
      if (job) {
        await handleFailedJob(job.id ?? 'unknown', queueName, err, job.attemptsMade, job.data)
      }
    })

    worker.on('completed', (job) => {
      console.log(`[QueueService] Job ${job.id} completed on ${queueName}`)
    })

    workers.set(queueName, worker)
    console.log(`[QueueService] Worker started for queue: ${queueName}`)
    return worker
  },

  /**
   * Gracefully close all queues and workers.
   */
  async close(): Promise<void> {
    const closeWorkers = Array.from(workers.values()).map((w) => w.close())
    const closeQueues = Array.from(queues.values()).map((q) => q.close())

    await Promise.all([...closeWorkers, ...closeQueues])

    workers.clear()
    queues.clear()

    console.log('[QueueService] All queues and workers closed')
  },

  /**
   * Get the number of active workers.
   */
  get workerCount(): number {
    return workers.size
  },

  /**
   * Get the number of registered queues.
   */
  get queueCount(): number {
    return queues.size
  },
}

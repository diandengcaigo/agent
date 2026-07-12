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
import {
  processExportJob,
  processToolExecJob,
  processWebhookDeliveryJob,
} from './job-handlers'

/** Supported queue names */
export type QueueName = 'agent-run' | 'tool-exec' | 'export-job' | 'webhook-deliver'

/** Default Redis connection for BullMQ */
const DEFAULT_REDIS: ConnectionOptions = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  db: Number(process.env.REDIS_DB) || 0,
}

/** Map from queue identity to its BullMQ Queue instance */
const queues = new Map<string, Queue>()

/** Map from queue identity to its BullMQ Worker instance */
const workers = new Map<string, Worker>()

function getQueueKey(name: QueueName, connection: ConnectionOptions = DEFAULT_REDIS): string {
  return `${name}:${serializeConnection(connection)}`
}

function serializeConnection(connection: ConnectionOptions): string {
  const normalizedConnection = connection as Partial<{
    host: string
    port: number
    username: string
    password: string
    db: number
    url: string
  }>
  const normalized = {
    host: normalizedConnection.host ?? null,
    port: normalizedConnection.port ?? null,
    username: normalizedConnection.username ?? null,
    password: normalizedConnection.password ?? null,
    db: normalizedConnection.db ?? null,
    url: normalizedConnection.url ?? null,
  }
  return JSON.stringify(normalized)
}

/**
 * Get or create a BullMQ Queue by name and connection identity.
 */
function getQueue(name: QueueName, connection: ConnectionOptions = DEFAULT_REDIS): Queue {
  const key = getQueueKey(name, connection)
  let q = queues.get(key)
  if (!q) {
    q = new Queue(name, { connection })
    queues.set(key, q)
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
   * Get aggregated job counts for a queue.
   */
  async getJobCounts(queueName: QueueName): Promise<Record<string, number>> {
    const q = getQueue(queueName)
    return q.getJobCounts('waiting', 'active', 'paused', 'delayed', 'completed', 'failed', 'prioritized')
  },

  /**
   * Start a Worker for the given queue.
   * Workers are started lazily — call this once at app init for each queue you want to consume.
   */
  startWorker(queueName: QueueName, connection: ConnectionOptions = DEFAULT_REDIS): Worker {
    const key = getQueueKey(queueName, connection)
    if (workers.has(key)) {
      return workers.get(key)!
    }

    const worker = new Worker(
      queueName,
      async (job) => {
        switch (queueName) {
          case 'agent-run':
            return processRunJob(job)
          case 'tool-exec':
            return processToolExecJob(job as Job)
          case 'export-job':
            return processExportJob(job as Job)
          case 'webhook-deliver':
            return processWebhookDeliveryJob(job as Job)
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

    workers.set(key, worker)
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

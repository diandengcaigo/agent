import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('bullmq', () => {
  class MockQueue {
    readonly name: string
    readonly connection: unknown

    constructor(name: string, options: { connection: unknown }) {
      this.name = name
      this.connection = options.connection
    }

    async add() {
      return { id: 'job-1' }
    }

    async getJob() {
      return null
    }

    async getJobCounts() {
      return {}
    }

    async close() {}
  }

  class MockWorker {
    readonly name: string
    readonly connection: unknown
    readonly processor: unknown

    constructor(name: string, processor: unknown, options: { connection: unknown }) {
      this.name = name
      this.processor = processor
      this.connection = options.connection
    }

    on() {}

    async close() {}
  }

  return {
    Queue: MockQueue,
    Worker: MockWorker,
  }
})

vi.mock('./workers/run-worker', () => ({
  processRunJob: vi.fn(async () => 'run-ok'),
}))

vi.mock('./dead-letter', () => ({
  handleFailedJob: vi.fn(async () => undefined),
}))

vi.mock('./job-handlers', () => ({
  processExportJob: vi.fn(async () => 'export-ok'),
  processToolExecJob: vi.fn(async () => 'tool-ok'),
  processWebhookDeliveryJob: vi.fn(async () => 'webhook-ok'),
}))

import { queueService } from './queue-service'

describe('queue service', () => {
  afterEach(async () => {
    await queueService.close()
    vi.restoreAllMocks()
  })

  it('reuses workers for the same queue connection identity and separates distinct connections', () => {
    const sharedConnectionA = { host: 'localhost', port: 6379, db: 1 }
    const sharedConnectionB = { host: 'localhost', port: 6379, db: 1 }
    const isolatedConnection = { host: 'localhost', port: 6379, db: 2 }

    const first = queueService.startWorker('agent-run', sharedConnectionA)
    const second = queueService.startWorker('agent-run', sharedConnectionB)
    const third = queueService.startWorker('agent-run', isolatedConnection)

    expect(second).toBe(first)
    expect(third).not.toBe(first)
    expect(queueService.workerCount).toBe(2)
  })
})

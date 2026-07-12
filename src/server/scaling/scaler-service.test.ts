import { afterEach, describe, expect, it, vi } from 'vitest'

import { queueService } from '@/server/queue/queue-service'

import { ScalerService } from './scaler-service'

describe('scaler service', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('derives queue length and load from queue counts', async () => {
    const spy = vi.spyOn(queueService, 'getJobCounts').mockResolvedValue({
      waiting: 21,
      active: 3,
      paused: 1,
      delayed: 4,
      prioritized: 0,
      completed: 0,
      failed: 0,
    })

    const service = new ScalerService({ queueName: 'agent-run' })
    const queueLength = await service.getQueueLength()
    const workerLoad = await service.getWorkerLoad()
    const decision = await service.shouldScale(2)

    expect(spy).toHaveBeenCalled()
    expect(queueLength).toBe(29)
    expect(workerLoad).toBeCloseTo(3 / 29, 5)
    expect(decision.shouldScale).toBe(true)
    expect(decision.desiredReplicas).toBeGreaterThan(2)
  })

  it('returns zero load for unknown queue names', async () => {
    const service = new ScalerService({ queueName: 'not-a-queue' as never })
    expect(await service.getWorkerLoad()).toBe(0)
  })
})

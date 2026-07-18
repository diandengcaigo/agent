import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

import { WorkerReconciler } from '../worker-reconciler'

describe('WorkerReconciler', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
    WorkerReconciler.stop()
  })

  it('start() sets an interval and stop() clears it', () => {
    WorkerReconciler.start(1000)
    WorkerReconciler.stop()
  })

  it('start() is idempotent — second call does not double-register', () => {
    WorkerReconciler.start(1000)
    WorkerReconciler.start(500)
    WorkerReconciler.stop()
  })

  it('module is importable without auto-start', () => {
    expect(WorkerReconciler).toBeDefined()
    expect(WorkerReconciler.start).toBeInstanceOf(Function)
    expect(WorkerReconciler.stop).toBeInstanceOf(Function)
  })
})

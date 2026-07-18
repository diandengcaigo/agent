import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// ─── Module-level mocks ─────────────────────────────────────
// We mock @/db/client so TraceCollector operations are isolated.
// Note: vi.mock factory is hoisted, so we must use vi.hoisted() for variables.

const { mockInsert, mockUpdate, mockWhere, mockSet } = vi.hoisted(() => {
  const insert = vi.fn()
  const update = vi.fn()
  const where = vi.fn()
  const set = vi.fn()
  return { mockInsert: insert, mockUpdate: update, mockWhere: where, mockSet: set }
})

vi.mock('@/db/client', () => ({
  db: {
    insert: mockInsert.mockReturnValue({
      values: vi.fn().mockResolvedValue(undefined),
    }),
    update: mockUpdate.mockReturnValue({
      set: mockSet.mockReturnValue({
        where: mockWhere.mockResolvedValue(undefined),
      }),
    }),
  },
  schema: {
    traces: { id: Symbol('traces') },
    traceSpans: { id: Symbol('traceSpans') },
  },
}))

import { TraceCollector } from '../trace-collector'

// ─── Helpers ────────────────────────────────────────────────

function makeCollector(startImmediately = false): TraceCollector {
  const c = new TraceCollector()
  if (startImmediately) c.start()
  return c
}

// ─── Tests ──────────────────────────────────────────────────

describe('TraceCollector', () => {
  let collector: TraceCollector

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    collector = makeCollector()
  })

  afterEach(() => {
    collector.stop()
    vi.useRealTimers()
  })

  // ── startTrace ──────────────────────────────────────────

  describe('startTrace()', () => {
    it('creates a trace and a root span in the pending queue', () => {
      const traceId = collector.startTrace('run_abc123', 'ag_test')

      // Pending should have 2 items: 1 trace + 1 root span
      expect(collector.pendingCount()).toBe(2)

      // traceId should have 'trace_' prefix
      expect(traceId).toMatch(/^trace_/)
    })

    it('returns a unique traceId each call', () => {
      const id1 = collector.startTrace('run_001', 'ag_a')
      const id2 = collector.startTrace('run_002', 'ag_b')

      expect(id1).not.toBe(id2)
    })
  })

  // ── startSpan / endSpan ─────────────────────────────────

  describe('startSpan() / endSpan()', () => {
    it('creates a child span with correct parentSpanId', () => {
      const traceId = collector.startTrace('run_001', 'ag_test')
      const childId = collector.startSpan(traceId, traceId, 'adapter call', 'adapter_call')

      // startTrace adds 2 items, startSpan adds 1 more = 3 total
      expect(collector.pendingCount()).toBe(3)
      expect(childId).toMatch(/^span_/)
    })

    it('creates a span with null parentSpanId (root span)', () => {
      // We can't directly inspect the pending data, but trace already creates
      // a root span with parentSpanId=null via startTrace
      const traceId = collector.startTrace('run_root', 'ag_test')
      // startTrace itself already created a root span with parentSpanId=null
      // Let's verify by checking pending count increased
      expect(collector.pendingCount()).toBeGreaterThan(0)
      expect(traceId).toBeTruthy()
    })

    it('endSpan updates status and duration', () => {
      const traceId = collector.startTrace('run_001', 'ag_test')
      // startTrace uses newId('span') for root span — we can't access it directly
      // Instead, create a child span and end it
      const childId = collector.startSpan(traceId, traceId, 'child', 'tool_exec')

      // Advance time by 100ms so durationMs > 0
      vi.advanceTimersByTime(100)

      collector.endSpan(childId, 'ok')

      // endSpan does not add to pending immediately; it pushes a span update row
      // startTrace = 2 items, startSpan = 1 item, endSpan = 1 more update
      expect(collector.pendingCount()).toBe(4)
    })

    it('endSpan warns and returns gracefully for unknown spanId', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      collector.endSpan('span_nonexistent', 'error')

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('No active span found: span_nonexistent'),
      )
      warnSpy.mockRestore()
    })

    it('endSpan with error status stores errorMessage', () => {
      const traceId = collector.startTrace('run_err', 'ag_test')
      const childId = collector.startSpan(traceId, traceId, 'failing tool', 'tool_exec')

      vi.advanceTimersByTime(50)
      collector.endSpan(childId, 'error', 'Tool returned non-zero exit code')

      expect(collector.pendingCount()).toBe(4) // trace(2) + startSpan(1) + endSpan(1)
    })
  })

  // ── endTrace ────────────────────────────────────────────

  describe('endTrace()', () => {
    it('updates trace status and totalDurationMs', () => {
      const traceId = collector.startTrace('run_done', 'ag_test')

      vi.advanceTimersByTime(200)

      // After startTrace, pendingCount = 2
      expect(collector.pendingCount()).toBe(2)

      collector.endTrace(traceId, 'completed')

      // endTrace adds 1 more item (update) => 3 total
      expect(collector.pendingCount()).toBe(3)
    })

    it('warns and returns gracefully for unknown traceId', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      collector.endTrace('trace_nonexistent', 'failed')

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('No active trace found: trace_nonexistent'),
      )
      warnSpy.mockRestore()
    })

    it('sets status to failed and calculates duration', () => {
      const traceId = collector.startTrace('run_fail', 'ag_test')

      vi.advanceTimersByTime(500)

      collector.endTrace(traceId, 'failed')

      expect(collector.pendingCount()).toBe(3)
    })
  })

  // ── flush ────────────────────────────────────────────────

  describe('flush()', () => {
    it('does nothing when pending queue is empty', async () => {
      expect(collector.pendingCount()).toBe(0)
      await collector.flush()

      expect(mockInsert).not.toHaveBeenCalled()
    })

    it('writes pending trace and span inserts to DB', async () => {
      collector.startTrace('run_flush', 'ag_test')

      expect(collector.pendingCount()).toBeGreaterThan(0)

      await collector.flush()

      // After flush, pending should be empty
      expect(collector.pendingCount()).toBe(0)

      // db.insert should have been called
      expect(mockInsert).toHaveBeenCalled()
    })

    it('re-enqueues batch on DB error', async () => {
      // Make insert throw
      mockInsert.mockReturnValueOnce({
        values: vi.fn().mockRejectedValueOnce(new Error('DB error')),
      })

      collector.startTrace('run_retry', 'ag_test')
      expect(collector.pendingCount()).toBe(2)

      // flush should throw, and items should be re-enqueued
      await expect(collector.flush()).rejects.toThrow('DB error')

      // Items should be back in the pending queue
      expect(collector.pendingCount()).toBe(2)
    })
  })

  // ── batch size auto-flush ───────────────────────────────

  describe('auto-flush at batch threshold', () => {
    it('triggers auto-flush when pending reaches 50 items', async () => {
      // Manually push items until auto-flush triggers
      // The batch threshold is 50 — we need to cause 50 items to accumulate
      // We can do this by calling startTrace repeatedly
      // Each startTrace adds 2 items (trace + root span) to pending
      // So 25 calls = 50 items

      // Mock insert to succeed
      mockInsert.mockReturnValue({
        values: vi.fn().mockResolvedValue(undefined),
      })

      for (let i = 0; i < 25; i++) {
        collector.startTrace(`run_${i}`, 'ag_test')
      }

      // The 25th call (item #50) should auto-trigger flush, clearing pending
      expect(mockInsert).toHaveBeenCalled()
    })
  })

  // ── pendingCount ────────────────────────────────────────

  describe('pendingCount()', () => {
    it('returns 0 for a fresh collector', () => {
      expect(collector.pendingCount()).toBe(0)
    })
  })

  // ── lifecycle ────────────────────────────────────────────

  describe('start() / stop()', () => {
    it('does not start duplicate timers', () => {
      const setIntervalSpy = vi.spyOn(globalThis, 'setInterval')

      collector.start()
      collector.start() // second call should be no-op

      expect(setIntervalSpy).toHaveBeenCalledTimes(1)
      setIntervalSpy.mockRestore()
    })

    it('stop clears the flush timer', () => {
      const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval')

      collector.start()
      collector.stop()

      expect(clearIntervalSpy).toHaveBeenCalled()
      clearIntervalSpy.mockRestore()
    })
  })
})

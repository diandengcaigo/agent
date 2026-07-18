import { describe, expect, it, vi } from 'vitest'

import { EventBus } from './event-bus'
import type { StreamEvent } from '@/shared/types'

function makeEvent(runId: string): StreamEvent {
  return {
    type: 'run.start',
    conversationId: `conv-${runId}`,
    timestamp: 1700000000000,
    runId,
    agentId: 'agent-1',
    triggerMessageId: 'msg-1',
  }
}

describe('EventBus', () => {
  it('keeps raw subscribe behavior while adding buffered replay entries', () => {
    const bus = new EventBus()
    const rawListener = vi.fn()
    const bufferedListener = vi.fn()

    const unsubscribeRaw = bus.subscribe(rawListener)
    const unsubscribeBuffered = bus.subscribeBuffered(bufferedListener)

    bus.publish(makeEvent('run-1'))

    expect(rawListener).toHaveBeenCalledWith(expect.objectContaining({ runId: 'run-1' }))
    expect(bufferedListener).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '1',
        seq: 1,
        event: expect.objectContaining({ runId: 'run-1' }),
      }),
    )

    unsubscribeRaw()
    unsubscribeBuffered()
  })

  it('replays only events after the provided cursor', () => {
    const bus = new EventBus()
    bus.publish(makeEvent('run-1'))
    bus.publish(makeEvent('run-2'))
    bus.publish(makeEvent('run-3'))

    expect(bus.replayAfter('1').map((entry) => (entry.event as { runId: string }).runId)).toEqual([
      'run-2',
      'run-3',
    ])
    expect(bus.replayAfter('3')).toEqual([])
    expect(bus.replayAfter('not-a-seq')).toEqual([])
  })

  it('keeps only the configured replay window', () => {
    const bus = new EventBus(2)
    bus.publish(makeEvent('run-1'))
    bus.publish(makeEvent('run-2'))
    bus.publish(makeEvent('run-3'))

    expect(bus.getMetrics()).toMatchObject({
      replayBufferSize: 2,
      replayLimit: 2,
      lastSeq: 3,
    })
    expect(bus.replayAfter('0').map((entry) => (entry.event as { runId: string }).runId)).toEqual([
      'run-2',
      'run-3',
    ])
  })
})

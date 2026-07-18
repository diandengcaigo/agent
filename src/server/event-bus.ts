import { EventEmitter } from 'node:events'

import type { StreamEvent } from '@/shared/types'

const DEFAULT_REPLAY_LIMIT = 500

export interface BufferedStreamEvent {
  id: string
  seq: number
  event: StreamEvent
  occurredAt: number
}

export interface EventBusMetrics {
  replayBufferSize: number
  replayLimit: number
  lastSeq: number
  rawListenerCount: number
  bufferedListenerCount: number
}

/**
 * 进程内事件总线。所有 Adapter 产生的 StreamEvent 经由此分发到 SSE 订阅者。
 *
 * 设计要点：
 *  - 单例：跨 Next.js HMR 用 globalThis 保活
 *  - emitter.setMaxListeners(0)：本地单进程预计同时 ≤ 几十个订阅者，但
 *    /api/stream 长连接 + 偶发重连可能短期内堆积，关闭限制避免误警告
 *  - replayBuffer：只做短窗口断线续传，不承担持久化审计职责
 */
export class EventBus {
  private emitter = new EventEmitter()
  private replayBuffer: BufferedStreamEvent[] = []
  private seq = 0

  constructor(private readonly replayLimit = DEFAULT_REPLAY_LIMIT) {
    this.emitter.setMaxListeners(0)
  }

  publish(event: StreamEvent): void {
    const entry = this.appendReplayEvent(event)
    this.emitter.emit('event', event)
    this.emitter.emit('buffered-event', entry)
  }

  replayAfter(cursor?: string | null): BufferedStreamEvent[] {
    const afterSeq = parseReplayCursor(cursor)
    if (afterSeq === null) return []
    return this.replayBuffer.filter((entry) => entry.seq > afterSeq)
  }

  subscribe(listener: (event: StreamEvent) => void): () => void {
    this.emitter.on('event', listener)
    return () => {
      this.emitter.off('event', listener)
    }
  }

  subscribeBuffered(listener: (entry: BufferedStreamEvent) => void): () => void {
    this.emitter.on('buffered-event', listener)
    return () => {
      this.emitter.off('buffered-event', listener)
    }
  }

  getMetrics(): EventBusMetrics {
    return {
      replayBufferSize: this.replayBuffer.length,
      replayLimit: this.replayLimit,
      lastSeq: this.seq,
      rawListenerCount: this.emitter.listenerCount('event'),
      bufferedListenerCount: this.emitter.listenerCount('buffered-event'),
    }
  }

  private appendReplayEvent(event: StreamEvent): BufferedStreamEvent {
    this.seq += 1
    const entry: BufferedStreamEvent = {
      id: String(this.seq),
      seq: this.seq,
      event,
      occurredAt: Date.now(),
    }
    this.replayBuffer.push(entry)
    if (this.replayBuffer.length > this.replayLimit) {
      this.replayBuffer.splice(0, this.replayBuffer.length - this.replayLimit)
    }
    return entry
  }
}

function parseReplayCursor(cursor?: string | null): number | null {
  if (!cursor) return null
  const numeric = Number.parseInt(cursor, 10)
  if (!Number.isSafeInteger(numeric) || numeric < 0) return null
  return numeric
}

const globalForBus = globalThis as unknown as {
  __agenthubEventBus?: EventBus
}

export const eventBus = globalForBus.__agenthubEventBus ?? new EventBus()

if (!globalForBus.__agenthubEventBus) {
  globalForBus.__agenthubEventBus = eventBus
}

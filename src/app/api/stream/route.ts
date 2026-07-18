import type { NextRequest } from 'next/server'

import { recoverQueuedNativeDispatchTasks } from '@/server/agent-runner'
import type { BufferedStreamEvent } from '@/server/event-bus'
import { eventBus } from '@/server/event-bus'

function formatSseMessage(id: string, data: unknown): string {
  return `id: ${id}\ndata: ${JSON.stringify(data)}\n\n`
}

function controlEventId(type: string): string {
  return `control:${type}:${Date.now()}`
}

/**
 * GET /api/stream
 *
 * 全局 SSE 端点。所有会话的事件都从这一条流推出，事件携带 conversationId，
 * 前端按 id 分发到对应桶。详见 specs/02-stream-events.md。
 */
export async function GET(req: NextRequest) {
  void recoverQueuedNativeDispatchTasks()
  const encoder = new TextEncoder()
  const replayCursor = req.headers.get('last-event-id') ?? req.nextUrl.searchParams.get('after')

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false

      const send = (id: string, data: unknown) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(formatSseMessage(id, data)))
        } catch {
          // 控制器已关闭，忽略
        }
      }

      const sendBuffered = (entry: BufferedStreamEvent) => {
        send(entry.id, {
          ...entry.event,
          streamEventId: entry.id,
          streamSeq: entry.seq,
          replayedAt: Date.now(),
        })
      }

      // 推送一条 hello 让客户端立即知道连接 OK
      send(controlEventId('connected'), {
        type: 'connected',
        timestamp: Date.now(),
        replayCursor,
        streamMetrics: eventBus.getMetrics(),
      })

      for (const entry of eventBus.replayAfter(replayCursor)) {
        sendBuffered(entry)
      }

      const unsubscribe = eventBus.subscribeBuffered((entry) => {
        sendBuffered(entry)
      })

      // 15s 心跳防止中间代理 / 浏览器空闲断连
      const heartbeat = setInterval(() => {
        send(controlEventId('heartbeat'), {
          type: 'heartbeat',
          timestamp: Date.now(),
          streamMetrics: eventBus.getMetrics(),
        })
      }, 15000)

      const close = () => {
        if (closed) return
        closed = true
        clearInterval(heartbeat)
        unsubscribe()
        try {
          controller.close()
        } catch {
          // 已关闭
        }
      }

      req.signal.addEventListener('abort', close)
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}

import { listProjectEventsAfter } from '@/server/paac-event-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const url = new URL(req.url)
  const after = Number(url.searchParams.get('after') ?? '0')
  const initialEvents = await listProjectEventsAfter(id, Number.isFinite(after) && after > 0 ? after : 0, 1000)
  let lastOrdinal = initialEvents.at(-1)?.eventOrdinal ?? (Number.isFinite(after) && after > 0 ? after : 0)
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false

      const write = (payload: unknown) => {
        if (closed) return
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
      }

      write({ type: 'snapshot', projectId: id, after: lastOrdinal, events: initialEvents })

      const heartbeat = setInterval(async () => {
        if (closed) return
        try {
          const nextEvents = await listProjectEventsAfter(id, lastOrdinal, 1000)
          if (nextEvents.length > 0) {
            lastOrdinal = nextEvents.at(-1)?.eventOrdinal ?? lastOrdinal
            for (const event of nextEvents) {
              write({ type: 'append', projectId: id, event })
            }
          } else {
            write({ type: 'heartbeat', projectId: id, timestamp: Date.now() })
          }
        } catch (err) {
          write({ type: 'error', projectId: id, error: err instanceof Error ? err.message : String(err) })
        }
      }, 2000)

      const close = () => {
        if (closed) return
        closed = true
        clearInterval(heartbeat)
        try {
          controller.close()
        } catch {
          // ignore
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

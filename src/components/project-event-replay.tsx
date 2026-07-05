'use client'

import { RefreshCw, Radio } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ProjectEventRow } from '@/db/schema'

type ReplayPayload =
  | { type: 'snapshot'; projectId: string; after: number; events: ProjectEventRow[] }
  | { type: 'append'; projectId: string; event: ProjectEventRow }
  | { type: 'heartbeat'; projectId: string; timestamp: number }
  | { type: 'error'; projectId: string; error: string }

export function ProjectEventReplay({
  projectId,
  initialEvents,
}: {
  projectId: string
  initialEvents: ProjectEventRow[]
}) {
  const [events, setEvents] = useState<ProjectEventRow[]>(initialEvents)
  const [connected, setConnected] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)
  const [retryAttempt, setRetryAttempt] = useState(0)
  const [nextRetryAt, setNextRetryAt] = useState<number | null>(null)
  const latestOrdinalRef = useRef(initialEvents.at(-1)?.eventOrdinal ?? 0)
  const connectedRef = useRef(false)
  const retryAttemptRef = useRef(0)

  useEffect(() => {
    latestOrdinalRef.current = events.at(-1)?.eventOrdinal ?? latestOrdinalRef.current
  }, [events])

  useEffect(() => {
    let source: EventSource | null = null
    let retryTimer: number | null = null
    let closed = false

    const connect = () => {
      if (closed) return
      if (source) source.close()
      source = new EventSource(
        `/api/projects/${encodeURIComponent(projectId)}/events/stream?after=${latestOrdinalRef.current}`,
      )
      source.onopen = () => {
        connectedRef.current = true
        setConnected(true)
        setLastError(null)
        retryAttemptRef.current = 0
        setRetryAttempt(0)
        setNextRetryAt(null)
      }
      source.onmessage = (message) => {
        try {
          const payload = JSON.parse(message.data) as ReplayPayload
          if (payload.type === 'snapshot') {
            setEvents(dedupeByOrdinal(payload.events))
            latestOrdinalRef.current = payload.after
            return
          }
          if (payload.type === 'append') {
            latestOrdinalRef.current = Math.max(latestOrdinalRef.current, payload.event.eventOrdinal)
            setEvents((current) => mergeEvent(current, payload.event))
            return
          }
          if (payload.type === 'error') {
            setLastError(payload.error)
          }
        } catch (err) {
          setLastError(err instanceof Error ? err.message : String(err))
        }
      }
      source.onerror = () => {
        connectedRef.current = false
        setConnected(false)
        const delay = Math.min(1000 * 2 ** retryAttemptRef.current, 8000)
        retryAttemptRef.current = Math.min(retryAttemptRef.current + 1, 4)
        setRetryAttempt(retryAttemptRef.current)
        setNextRetryAt(Date.now() + delay)
        if (source) {
          source.close()
          source = null
        }
        if (retryTimer !== null) window.clearTimeout(retryTimer)
        retryTimer = window.setTimeout(connect, delay)
      }
    }

    connect()

    const reconnectOnFocus = () => {
      if (!document.hidden && !connectedRef.current) {
        if (retryTimer !== null) window.clearTimeout(retryTimer)
        retryAttemptRef.current = 0
        setRetryAttempt(0)
        connect()
      }
    }
    document.addEventListener('visibilitychange', reconnectOnFocus)

    return () => {
      closed = true
      if (source) source.close()
      if (retryTimer !== null) window.clearTimeout(retryTimer)
      document.removeEventListener('visibilitychange', reconnectOnFocus)
    }
  }, [projectId])

  const retryLabel = useMemo(() => {
    if (connected) return 'live'
    if (nextRetryAt === null) return `reconnecting · attempt ${retryAttempt + 1}`
    return `reconnecting · attempt ${retryAttempt + 1}`
  }, [connected, nextRetryAt, retryAttempt])

  const latestOrdinal = events.at(-1)?.eventOrdinal ?? 0

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={connected ? 'secondary' : 'outline'}>
          <Radio className="mr-1 size-3" />
          {retryLabel}
        </Badge>
        <span className="text-xs text-muted-foreground">last ordinal #{latestOrdinal}</span>
        <Button type="button" size="sm" variant="outline" onClick={() => window.location.reload()}>
          <RefreshCw className="size-4" />
          Reload
        </Button>
      </div>
      {lastError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {lastError}
        </div>
      ) : null}
      <div className="space-y-2">
        {events.length === 0 ? (
          <div className="rounded-xl border border-dashed px-4 py-6 text-sm text-muted-foreground">No events in replay.</div>
        ) : (
          <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
            {events.slice().reverse().map((event) => (
              <div key={event.id} className="rounded-xl border bg-background px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">#{event.eventOrdinal}</span>
                  <Badge variant="outline">{event.type}</Badge>
                  <Badge variant={event.actorType === 'system' ? 'secondary' : 'default'}>{event.actorType}</Badge>
                  <span className="text-xs text-muted-foreground">{new Date(event.createdAt).toLocaleString()}</span>
                </div>
                <div className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                  <span className="min-w-0 break-all">task {event.taskId ?? 'none'}</span>
                  <span className="min-w-0 break-all">actor {event.actorId ?? 'n/a'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function dedupeByOrdinal(events: ProjectEventRow[]): ProjectEventRow[] {
  const seen = new Set<number>()
  const out: ProjectEventRow[] = []
  for (const event of events) {
    if (seen.has(event.eventOrdinal)) continue
    seen.add(event.eventOrdinal)
    out.push(event)
  }
  return out
}

function mergeEvent(events: ProjectEventRow[], next: ProjectEventRow): ProjectEventRow[] {
  if (events.some((event) => event.eventOrdinal === next.eventOrdinal)) return events
  return [...events, next]
}

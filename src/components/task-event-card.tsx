'use client'

import type { TaskEvent } from '@/shared/types'

export function TaskEventCard({ event }: { event: TaskEvent }) {
  const summary = readSummary(event.payload)

  return (
    <div className="rounded-md border bg-card px-3 py-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{event.type.replaceAll('_', ' ')}</span>
        <span className="text-[10px] text-muted-foreground">#{event.eventOrdinal}</span>
      </div>
      {summary ? <p className="mt-1 line-clamp-2 text-muted-foreground">{summary}</p> : null}
    </div>
  )
}

function readSummary(payload: TaskEvent['payload']): string | null {
  if (payload && typeof payload === 'object' && 'summary' in payload && typeof payload.summary === 'string') {
    return payload.summary
  }
  if (
    payload &&
    typeof payload === 'object' &&
    'reason' in payload &&
    typeof payload.reason === 'string'
  ) {
    return payload.reason
  }
  return null
}

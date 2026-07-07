'use client'

import { useCallback, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

// ─── Types ──────────────────────────────────────────────────

export interface OrgAuditEvent {
  id: string
  projectId: string | null
  entityType: string
  entityId: string
  action: string
  actorId: string | null
  metadata: Record<string, unknown> | null
  eventOrdinal: number
  createdAt: number
}

export type AuditFilterKey = 'user' | 'project' | 'run' | 'tool'

interface OrgAuditTimelineProps {
  events: OrgAuditEvent[]
  className?: string
  pageSize?: number
}

// ─── Filter model ──────────────────────────────────────────

interface TimelineFilters {
  user: string
  project: string
  run: string
  tool: string
}

const INITIAL_FILTERS: TimelineFilters = { user: '', project: '', run: '', tool: '' }

// ─── Helpers ────────────────────────────────────────────────

const ACTION_COLORS: Record<string, string> = {
  created: 'border-l-emerald-500',
  updated: 'border-l-sky-500',
  deleted: 'border-l-red-500',
  approved: 'border-l-emerald-500',
  rejected: 'border-l-red-500',
  completed: 'border-l-emerald-500',
  failed: 'border-l-red-500',
}

const ACTION_BADGE: Record<string, { label: string; className: string }> = {
  created: {
    label: 'Created',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  updated: {
    label: 'Updated',
    className: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  deleted: {
    label: 'Deleted',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
  approved: {
    label: 'Approved',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  rejected: {
    label: 'Rejected',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
  completed: {
    label: 'Completed',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  failed: {
    label: 'Failed',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
}

function getActionDisplay(action: string): { label: string; className: string } {
  return ACTION_BADGE[action] ?? {
    label: action,
    className: 'border-border bg-muted text-muted-foreground',
  }
}

function getBorderClass(action: string): string {
  return ACTION_COLORS[action] ?? 'border-l-border'
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleString()
}

function matchesFilter(event: OrgAuditEvent, filters: TimelineFilters): boolean {
  if (filters.user && !event.actorId?.toLowerCase().includes(filters.user.toLowerCase())) return false
  if (filters.project && !event.projectId?.toLowerCase().includes(filters.project.toLowerCase())) return false
  if (filters.run) {
    const entityMatch = event.entityId.toLowerCase().includes(filters.run.toLowerCase())
    const metaMatch =
      event.metadata &&
      Object.values(event.metadata).some(
        (v) => typeof v === 'string' && v.toLowerCase().includes(filters.run.toLowerCase()),
      )
    if (!entityMatch && !metaMatch) return false
  }
  if (filters.tool) {
    if (
      event.entityType !== 'tool_invocation' ||
      !event.entityId.toLowerCase().includes(filters.tool.toLowerCase())
    )
      return false
  }
  return true
}

// ─── Component ──────────────────────────────────────────────

export function OrgAuditTimeline({
  events,
  className,
  pageSize = 20,
}: OrgAuditTimelineProps) {
  const [filters, setFilters] = useState<TimelineFilters>(INITIAL_FILTERS)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [visibleCount, setVisibleCount] = useState(pageSize)

  const filteredEvents = useMemo(
    () => events.filter((event) => matchesFilter(event, filters)),
    [events, filters],
  )

  const visibleEvents = useMemo(
    () => filteredEvents.slice(0, visibleCount),
    [filteredEvents, visibleCount],
  )

  const hasMore = visibleCount < filteredEvents.length

  const updateFilter = useCallback((key: AuditFilterKey, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setVisibleCount(pageSize)
  }, [pageSize])

  const toggleExpand = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const showMore = useCallback(() => {
    setVisibleCount((prev) => prev + pageSize)
  }, [pageSize])

  const clearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS)
    setVisibleCount(pageSize)
  }, [pageSize])

  const hasActiveFilters = Object.values(filters).some((v) => v.length > 0)

  return (
    <Card className={cn('border-border/70 bg-card/95 shadow-sm', className)}>
      <CardHeader className="gap-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <svg
            className="size-5 text-primary"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 3v18h18" />
            <path d="m19 9-5 5-4-4-3 3" />
          </svg>
          Org Audit Timeline
        </CardTitle>
        <CardDescription>
          Audit trail of actions across projects, runs, tools, and users.
        </CardDescription>

        {/* Filter bar */}
        <div className="grid gap-2 rounded-lg border bg-muted/20 p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
          <FilterInput
            label="User"
            placeholder="Filter by actor..."
            value={filters.user}
            onChange={(v) => updateFilter('user', v)}
          />
          <FilterInput
            label="Project"
            placeholder="Filter by project..."
            value={filters.project}
            onChange={(v) => updateFilter('project', v)}
          />
          <FilterInput
            label="Run"
            placeholder="Filter by run ID..."
            value={filters.run}
            onChange={(v) => updateFilter('run', v)}
          />
          <FilterInput
            label="Tool"
            placeholder="Filter by tool name..."
            value={filters.tool}
            onChange={(v) => updateFilter('tool', v)}
          />
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="self-end">
              Clear
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Showing {visibleEvents.length} of {filteredEvents.length} event
          {filteredEvents.length === 1 ? '' : 's'}
          {hasActiveFilters ? ' (filtered)' : ''}.
        </p>
      </CardHeader>

      <CardContent>
        {visibleEvents.length === 0 ? (
          <div className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
            {hasActiveFilters
              ? 'No events match the current filters.'
              : 'No audit events recorded yet.'}
          </div>
        ) : (
          <div className="space-y-1">
            {visibleEvents.map((event) => {
              const isExpanded = expanded.has(event.id)
              const display = getActionDisplay(event.action)
              return (
                <div
                  key={event.id}
                  className={cn(
                    'overflow-hidden rounded-lg border border-l-4 bg-card transition hover:bg-muted/10',
                    getBorderClass(event.action),
                  )}
                >
                  {/* Summary row */}
                  <button
                    onClick={() => toggleExpand(event.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left"
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <Badge variant="outline" className={cn('text-[10px]', display.className)}>
                        {display.label}
                      </Badge>
                      <span className="truncate text-sm font-medium">{event.entityType}</span>
                      <code className="max-w-[180px] truncate rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                        {event.entityId}
                      </code>
                      {event.actorId && (
                        <span className="text-xs text-muted-foreground">
                          by {event.actorId}
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground">
                      <span>#{event.eventOrdinal}</span>
                      <span>{formatTime(event.createdAt)}</span>
                      <svg
                        className={cn(
                          'size-3 transition-transform',
                          isExpanded && 'rotate-180',
                        )}
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </div>
                  </button>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="border-t bg-muted/10 px-3 py-3 text-xs">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <DetailItem label="Event ID" value={event.id} mono />
                        <DetailItem label="Ordinal" value={`#${event.eventOrdinal}`} />
                        <DetailItem label="Action" value={event.action} />
                        <DetailItem label="Entity Type" value={event.entityType} />
                        <DetailItem label="Entity ID" value={event.entityId} mono />
                        {event.projectId && (
                          <DetailItem label="Project ID" value={event.projectId} mono />
                        )}
                        {event.actorId && (
                          <DetailItem label="Actor" value={event.actorId} />
                        )}
                        <DetailItem label="Timestamp" value={formatTime(event.createdAt)} />
                      </div>
                      {event.metadata && Object.keys(event.metadata).length > 0 && (
                        <div className="mt-3">
                          <p className="mb-1 font-medium text-muted-foreground">Metadata</p>
                          <pre className="overflow-x-auto rounded border bg-background p-2 text-[10px]">
                            {JSON.stringify(event.metadata, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Show more */}
        {hasMore && (
          <div className="mt-4 text-center">
            <Button variant="outline" size="sm" onClick={showMore}>
              Show {Math.min(pageSize, filteredEvents.length - visibleCount)} more events
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Sub-components ─────────────────────────────────────────

function FilterInput({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="grid gap-1">
      <label className="text-[11px] font-medium text-muted-foreground">{label}</label>
      <Input
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 text-xs"
      />
    </div>
  )
}

function DetailItem({
  label,
  value,
  mono,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div>
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <p className={cn('mt-0.5 truncate', mono && 'font-mono text-[11px]')}>{value}</p>
    </div>
  )
}

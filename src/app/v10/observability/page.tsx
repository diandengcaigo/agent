'use client'

import { useCallback, useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

// ─── Types ────────────────────────────────────────────────────

interface Trace {
  id: string
  runId: string
  agentId: string
  status: 'running' | 'completed' | 'failed'
  startedAt: number
  endedAt: number | null
  totalDurationMs: number | null
  rootSpanId: string | null
}

interface TraceSpan {
  id: string
  traceId: string
  parentSpanId: string | null
  name: string
  spanType: string
  status: 'ok' | 'error'
  startedAt: number
  endedAt: number | null
  durationMs: number | null
  attributes: Record<string, unknown> | null
  errorMessage: string | null
}

interface SpanTreeNode {
  span: TraceSpan
  children: SpanTreeNode[]
}

interface TraceListResponse {
  traces: Trace[]
  total: number
  page: number
  pageSize: number
}

interface TraceDetailResponse {
  trace: Trace
  spans: TraceSpan[]
  spanTree: SpanTreeNode[]
}

interface SummaryResponse {
  totalTraces: number
  completedTraces: number
  failedTraces: number
  runningTraces: number
  failureRate: number
  avgDurationMs: number | null
  slowestAgent: {
    agentId: string
    avgDurationMs: number
    traceCount: number
  } | null
}

// ─── Helpers ──────────────────────────────────────────────────

function formatTime(value: number | null | undefined): string {
  if (!value || value <= 0) return 'unknown'
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatDuration(ms: number | null | undefined): string {
  if (ms == null) return '—'
  if (ms < 1000) return `${ms}ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`
  return `${(ms / 60_000).toFixed(1)}m`
}

function statusColor(status: string): string {
  switch (status) {
    case 'completed':
    case 'ok':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
    case 'running':
      return 'bg-blue-500/20 text-blue-300 border-blue-500/30'
    case 'failed':
    case 'error':
      return 'bg-red-500/20 text-red-300 border-red-500/30'
    default:
      return 'bg-slate-500/20 text-slate-300 border-slate-500/30'
  }
}

// ─── Page ─────────────────────────────────────────────────────

export default function ObservabilityPage() {
  // Summary
  const [summary, setSummary] = useState<SummaryResponse | null>(null)

  // Trace list
  const [traces, setTraces] = useState<Trace[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)

  // Filters
  const [filterAgentId, setFilterAgentId] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  // Selected trace detail
  const [selectedTrace, setSelectedTrace] = useState<Trace | null>(null)
  const [selectedSpans, setSelectedSpans] = useState<TraceSpan[]>([])
  const [selectedSpanTree, setSelectedSpanTree] = useState<SpanTreeNode[]>([])
  const [detailLoading, setDetailLoading] = useState(false)

  const pageSize = 20

  // ── Fetch summary ──────────────────────────────────────

  useEffect(() => {
    fetch('/api/v10/observability/summary')
      .then((res) => res.json())
      .then((data) => setSummary(data))
      .catch(() => {})
  }, [])

  // ── Fetch traces ───────────────────────────────────────

  const fetchTraces = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('page', String(page))
      params.set('pageSize', String(pageSize))
      if (filterAgentId.trim()) params.set('agentId', filterAgentId.trim())
      if (filterStatus) params.set('status', filterStatus)

      const res = await fetch(`/api/v10/observability/traces?${params}`)
      const data: TraceListResponse = await res.json()
      setTraces(data.traces)
      setTotal(data.total)
    } finally {
      setLoading(false)
    }
  }, [page, filterAgentId, filterStatus])

  useEffect(() => {
    fetchTraces()
  }, [fetchTraces])

  // ── Fetch trace detail ─────────────────────────────────

  const fetchTraceDetail = useCallback(async (traceId: string) => {
    setDetailLoading(true)
    try {
      const res = await fetch(`/api/v10/observability/traces/${traceId}`)
      const data: TraceDetailResponse = await res.json()
      setSelectedTrace(data.trace)
      setSelectedSpans(data.spans)
      setSelectedSpanTree(data.spanTree)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const handleSelectTrace = useCallback(
    (trace: Trace) => {
      setSelectedTrace(trace)
      fetchTraceDetail(trace.id)
    },
    [fetchTraceDetail],
  )

  const totalPages = Math.ceil(total / pageSize)

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
            POC-3
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            Observability
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Trace and span inspection for agent runs
          </p>
        </div>

        {/* Summary cards */}
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            title="Total traces"
            value={String(summary?.totalTraces ?? '—')}
          />
          <SummaryCard
            title="Failure rate"
            value={
              summary != null ? `${summary.failureRate}%` : '—'
            }
            accent={summary && summary.failureRate > 10 ? 'text-red-300' : undefined}
          />
          <SummaryCard
            title="Avg duration"
            value={
              summary?.avgDurationMs != null
                ? formatDuration(summary.avgDurationMs)
                : '—'
            }
          />
          <SummaryCard
            title="Slowest agent"
            value={summary?.slowestAgent?.agentId ?? '—'}
            subtitle={
              summary?.slowestAgent
                ? `${formatDuration(summary.slowestAgent.avgDurationMs)} avg (${summary.slowestAgent.traceCount} traces)`
                : undefined
            }
          />
        </div>

        {/* Filters */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Input
            placeholder="Filter by agent ID"
            value={filterAgentId}
            onChange={(e) => {
              setFilterAgentId(e.target.value)
              setPage(1)
            }}
            className="h-10 w-64 rounded-2xl border-white/10 bg-white/5 text-sm text-white placeholder:text-slate-400"
          />
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value)
              setPage(1)
            }}
            className="h-10 rounded-2xl border border-white/10 bg-white/5 px-4 text-sm text-white outline-none"
          >
            <option value="">All statuses</option>
            <option value="running">Running</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
          <span className="text-sm text-slate-400">
            {total} trace{total !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Main content: list + detail */}
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          {/* Trace list */}
          <div>
            <Card className="border-white/10 bg-white/5">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-slate-200">
                  Traces
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <div className="px-4 py-8 text-center text-sm text-slate-400">
                    Loading...
                  </div>
                ) : traces.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-slate-400">
                    No traces found
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/5 text-left text-xs uppercase tracking-[0.12em] text-slate-400">
                          <th className="px-4 py-2 font-medium">Run ID</th>
                          <th className="px-4 py-2 font-medium">Agent</th>
                          <th className="px-4 py-2 font-medium">Status</th>
                          <th className="px-4 py-2 font-medium text-right">
                            Duration
                          </th>
                          <th className="px-4 py-2 font-medium text-right">
                            Started
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {traces.map((trace) => (
                          <tr
                            key={trace.id}
                            onClick={() => handleSelectTrace(trace)}
                            className={`cursor-pointer border-b border-white/5 transition hover:bg-white/5 ${
                              selectedTrace?.id === trace.id
                                ? 'bg-blue-500/10'
                                : ''
                            }`}
                          >
                            <td className="max-w-[120px] truncate px-4 py-2.5 font-mono text-xs text-slate-300">
                              {trace.runId}
                            </td>
                            <td className="max-w-[100px] truncate px-4 py-2.5 text-slate-300">
                              {trace.agentId}
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge
                                variant="outline"
                                className={`border px-2 py-0 text-[11px] font-medium ${statusColor(trace.status)}`}
                              >
                                {trace.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-300">
                              {formatDuration(trace.totalDurationMs)}
                            </td>
                            <td className="px-4 py-2.5 text-right text-xs text-slate-400">
                              {formatTime(trace.startedAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-white/5 px-4 py-3">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-full border-white/10 text-xs text-slate-300"
                    >
                      Previous
                    </Button>
                    <span className="text-xs text-slate-400">
                      Page {page} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-full border-white/10 text-xs text-slate-300"
                    >
                      Next
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Detail panel */}
          <div>
            {detailLoading ? (
              <Card className="border-white/10 bg-white/5">
                <CardContent className="flex items-center justify-center py-16">
                  <span className="text-sm text-slate-400">
                    Loading trace detail...
                  </span>
                </CardContent>
              </Card>
            ) : selectedTrace ? (
              <TraceDetailPanel
                trace={selectedTrace}
                spans={selectedSpans}
                spanTree={selectedSpanTree}
              />
            ) : (
              <Card className="border-white/10 bg-white/5">
                <CardContent className="flex items-center justify-center py-16">
                  <span className="text-sm text-slate-400">
                    Select a trace to inspect
                  </span>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Summary card ─────────────────────────────────────────────

function SummaryCard({
  title,
  value,
  accent,
  subtitle,
}: {
  title: string
  value: string
  accent?: string
  subtitle?: string
}) {
  return (
    <Card className="border-white/10 bg-white/5">
      <CardHeader className="pb-1">
        <CardTitle className="text-xs uppercase tracking-[0.16em] text-slate-400">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className={`text-xl font-semibold ${accent ?? 'text-slate-50'}`}>
          {value}
        </div>
        {subtitle && (
          <div className="mt-1 text-xs text-slate-400">{subtitle}</div>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Trace detail panel ───────────────────────────────────────

function TraceDetailPanel({
  trace,
  spans,
  spanTree,
}: {
  trace: Trace
  spans: TraceSpan[]
  spanTree: SpanTreeNode[]
}) {
  const maxDuration = spans.reduce((max, s) => {
    const d = s.durationMs ?? 0
    return d > max ? d : max
  }, 0)

  return (
    <Card className="border-white/10 bg-white/5">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-sm font-medium text-slate-200">
              Trace detail
            </CardTitle>
            <div className="mt-1 font-mono text-xs text-slate-400">
              {trace.id}
            </div>
          </div>
          <Badge
            variant="outline"
            className={`border px-2.5 py-0.5 text-xs font-medium ${statusColor(trace.status)}`}
          >
            {trace.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Trace metadata */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs uppercase tracking-[0.12em] text-slate-400">
              Run ID
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-200">
              {trace.runId}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.12em] text-slate-400">
              Agent ID
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-200">
              {trace.agentId}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.12em] text-slate-400">
              Started
            </div>
            <div className="mt-0.5 text-xs text-slate-200">
              {formatTime(trace.startedAt)}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.12em] text-slate-400">
              Duration
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-200">
              {formatDuration(trace.totalDurationMs)}
            </div>
          </div>
        </div>

        {/* Waterfall timeline */}
        <div>
          <div className="mb-2 text-xs uppercase tracking-[0.12em] text-slate-400">
            Waterfall — {spans.length} span{spans.length !== 1 ? 's' : ''}
          </div>
          <div className="space-y-0.5">
            {spanTree.map((node) => (
              <SpanNode
                key={node.span.id}
                node={node}
                maxDuration={maxDuration}
                depth={0}
              />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Span node (recursive) ────────────────────────────────────

function SpanNode({
  node,
  maxDuration,
  depth,
}: {
  node: SpanTreeNode
  maxDuration: number
  depth: number
}) {
  const { span, children } = node
  const duration = span.durationMs ?? 0
  const barWidth = maxDuration > 0 ? (duration / maxDuration) * 100 : 0

  return (
    <div>
      <div
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-white/5"
        style={{ paddingLeft: `${12 + depth * 20}px` }}
      >
        {/* Span name */}
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs text-slate-200">{span.name}</div>
          <div className="text-[10px] text-slate-500">{span.spanType}</div>
        </div>

        {/* Duration bar */}
        <div className="flex w-40 items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
            <div
              className={`h-full rounded-full transition-all ${
                span.status === 'error' ? 'bg-red-500/60' : 'bg-blue-500/60'
              }`}
              style={{ width: `${barWidth}%` }}
            />
          </div>
          <span className="w-14 text-right font-mono text-[11px] text-slate-400">
            {formatDuration(span.durationMs)}
          </span>
        </div>

        {/* Status indicator */}
        {span.status === 'error' && (
          <span className="text-[10px] text-red-400" title={span.errorMessage ?? ''}>
            ERROR
          </span>
        )}
      </div>

      {/* Children */}
      {children.length > 0 && (
        <div>
          {children.map((child) => (
            <SpanNode
              key={child.span.id}
              node={child}
              maxDuration={maxDuration}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

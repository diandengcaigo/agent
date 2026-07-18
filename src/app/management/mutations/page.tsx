'use client'

import { CheckCircle2, Loader2, XCircle, Zap } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

// ─── Types ────────────────────────────────────────────────────

interface MutationMetadata {
  approvalType: 'PROMPT_MUTATION'
  agentId: string
  oldPromptVersion?: string | null
  newPrompt: string
  diff: string
  reason: string
  rejectionReason?: string | null
}

interface MutationItem {
  id: string
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'EXECUTED' | 'EXPIRED' | 'CANCELLED'
  riskLevel: 'low' | 'medium' | 'high'
  metadata: MutationMetadata
  createdAt: number
  resolvedAt: number | null
  resolvedBy: string | null
  decisionReason: string | null
}

interface PaginatedResponse {
  items: MutationItem[]
  total: number
  page: number
  pageSize: number
}

type StatusTab = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'ALL'
const TABS: { key: StatusTab; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'REQUESTED', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
]

const STATUS_BADGE: Record<string, string> = {
  REQUESTED: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  EXECUTED: 'bg-blue-100 text-blue-800',
  EXPIRED: 'bg-gray-100 text-gray-600',
  CANCELLED: 'bg-gray-100 text-gray-600',
}

const RISK_BADGE: Record<string, string> = {
  low: 'border-green-300 text-green-700',
  medium: 'border-amber-300 text-amber-700',
  high: 'border-red-300 text-red-700',
}

// ─── Component ────────────────────────────────────────────────

export default function MutationsPage() {
  const [items, setItems] = useState<MutationItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [tab, setTab] = useState<StatusTab>('REQUESTED')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({})

  const pageSize = 20

  const fetchMutations = useCallback(async () => {
    setLoading(true)
    try {
      const status = tab === 'ALL' ? undefined : tab
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
      if (status) params.set('status', status)
      const res = await fetch(`/api/self-improvement/mutations?${params}`)
      if (!res.ok) throw new Error(await res.text())
      const data: PaginatedResponse = await res.json()
      setItems(data.items)
      setTotal(data.total)
    } catch (err) {
      console.error('[mutations] fetch failed', err)
    } finally {
      setLoading(false)
    }
  }, [tab, page])

  useEffect(() => { void fetchMutations() }, [fetchMutations])

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    setBusy(id)
    try {
      const body: Record<string, string> = { action, resolvedBy: 'operator' }
      if (action === 'reject' && rejectReasons[id]?.trim()) {
        body.decisionReason = rejectReasons[id].trim()
      }
      const res = await fetch(`/api/self-improvement/mutations/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error((await res.json()).error ?? 'unknown')
      void fetchMutations()
    } catch (err) {
      console.error(`[mutations] ${action} failed`, err)
    } finally {
      setBusy(null)
    }
  }

  const totalPages = Math.ceil(total / pageSize)

  return (
    <main className="h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6">
        <header className="flex items-center justify-between border-b pb-4">
          <div>
            <h1 className="text-2xl font-semibold">Self-Improvement Mutations</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Agent prompt mutation proposals — review, approve, or reject.
            </p>
          </div>
          <Link href="/management" className="text-sm text-muted-foreground underline-offset-2 hover:underline">
            &larr; Back to Management
          </Link>
        </header>

        {/* Status tabs */}
        <div className="flex gap-1 border-b">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => { setTab(t.key); setPage(1) }}
              className={`px-3 py-2 text-sm font-medium transition border-b-2 -mb-px ${
                tab === t.key
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label}
              {t.key !== 'ALL' && (
                <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                  {t.key === tab ? total : '...'}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground">
            No mutation proposals found.
          </div>
        ) : (
          <div className="grid gap-3">
            {items.map((item) => (
              <div key={item.id} className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{item.metadata.agentId}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE[item.status] ?? ''}`}>
                        {item.status}
                      </span>
                      <span className={`rounded-md border px-1.5 py-0.5 text-[10px] ${RISK_BADGE[item.riskLevel] ?? ''}`}>
                        {item.riskLevel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{item.metadata.reason}</p>
                    {item.metadata.diff && (
                      <pre className="mt-2 max-h-24 overflow-auto rounded-md bg-muted p-2 text-[11px] leading-relaxed">
                        {item.metadata.diff.slice(0, 600)}
                        {item.metadata.diff.length > 600 ? '...' : ''}
                      </pre>
                    )}
                    <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
                      <span>Created {new Date(item.createdAt).toLocaleString()}</span>
                      {item.resolvedBy && <span>Resolved by {item.resolvedBy}</span>}
                      {item.decisionReason && <span>Note: {item.decisionReason}</span>}
                    </div>
                  </div>

                  {item.status === 'REQUESTED' && (
                    <div className="flex shrink-0 flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAction(item.id, 'approve')}
                        disabled={busy === item.id}
                        className="inline-flex items-center gap-1.5 rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-green-700 disabled:opacity-50"
                      >
                        {busy === item.id ? <Loader2 className="size-3 animate-spin" /> : <CheckCircle2 className="size-3" />}
                        Approve
                      </button>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder="Reason..."
                          value={rejectReasons[item.id] ?? ''}
                          onChange={(e) => setRejectReasons((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          className="w-28 rounded-md border bg-background px-2 py-1 text-[11px] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleAction(item.id, 'reject')}
                          disabled={busy === item.id}
                          className="inline-flex items-center gap-1 rounded-md border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          {busy === item.id ? <Loader2 className="size-3 animate-spin" /> : <XCircle className="size-3" />}
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pb-4">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="rounded-md border px-3 py-1 text-sm disabled:opacity-30"
            >
              Prev
            </button>
            <span className="text-xs tabular-nums text-muted-foreground">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="rounded-md border px-3 py-1 text-sm disabled:opacity-30"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </main>
  )
}

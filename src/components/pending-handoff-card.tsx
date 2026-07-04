'use client'

import { Check, Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { isStalePendingActionError, stalePendingActionMessage } from '@/lib/api'
import type { PendingHandoff } from '@/shared/types'

export function PendingHandoffCard({
  conversationId,
  handoff,
  agents,
  onResolved,
}: {
  conversationId: string
  handoff: PendingHandoff
  agents: Array<{ id: string; name: string }>
  onResolved: (pendingId: string, status: 'approved' | 'rejected' | 'dispatched') => void
}) {
  const [resolvedToAgentId, setResolvedToAgentId] = useState(
    handoff.editableDraft.resolvedToAgentId ?? handoff.suggestedToAgentId ?? '',
  )
  const [pending, setPending] = useState(handoff.editableDraft.pending.join('\n'))
  const [criteria, setCriteria] = useState(handoff.editableDraft.acceptanceCriteria.join('\n'))
  const [instructions, setInstructions] = useState(handoff.editableDraft.instructions)
  const [busy, setBusy] = useState<null | 'approve' | 'reject'>(null)
  const [error, setError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const sourceIdentity = agentIdentity(agents, handoff.fromAgentId)
  const targetIdentity = resolvedToAgentId ? agentIdentity(agents, resolvedToAgentId) : 'unassigned'
  const topRiskReason = handoff.systemRiskReasons[0]?.message ?? 'No structured risk reason recorded'

  async function resolve(action: 'approve' | 'reject') {
    if (mountedRef.current) {
      setBusy(action)
      setError(null)
    }
    try {
      const response = await fetch(`/api/conversations/${conversationId}/pending-handoffs/${handoff.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action,
          version: handoff.version,
          resolvedToAgentId,
          pending: lines(pending),
          acceptanceCriteria: lines(criteria),
          instructions,
        }),
      })

      if (response.status === 409) {
        if (mountedRef.current) {
          setStale(true)
          setError(stalePendingActionMessage('这个 handoff'))
        }
        return
      }
      if (!response.ok) {
        if (mountedRef.current) {
          const body = await response.text()
          if (isStalePendingActionError(new Error(body))) {
            setStale(true)
            setError(stalePendingActionMessage('这个 handoff'))
          } else {
            setError(body)
          }
        }
        return
      }

      onResolved(handoff.id, action === 'approve' ? 'dispatched' : 'rejected')
    } catch (err) {
      if (mountedRef.current) {
        if (isStalePendingActionError(err)) {
          setStale(true)
          setError(stalePendingActionMessage('这个 handoff'))
        } else {
          setError(err instanceof Error ? err.message : String(err))
        }
      }
    } finally {
      if (mountedRef.current) {
        setBusy(null)
      }
    }
  }

  return (
    <section className="rounded-[24px] border border-border/70 bg-background/88 px-3 py-3 text-xs shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-medium leading-5">{handoff.originalRequest.summary}</div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
            <span className="rounded-full border border-border/70 bg-muted/60 px-1.5 py-0.5 shadow-sm">
              From {sourceIdentity}
            </span>
            <span className="rounded-full border border-border/70 bg-muted/60 px-1.5 py-0.5 shadow-sm">
              To {targetIdentity}
            </span>
            <span className="rounded-full border border-border/70 bg-muted/60 px-1.5 py-0.5 shadow-sm">
              {topRiskReason}
            </span>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-border/70 bg-background/85 px-2 py-0.5 text-[10px] text-muted-foreground shadow-sm">
          {handoff.systemRiskLevel}
        </span>
      </div>

      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_180px]">
        <div className="min-w-0 space-y-2 rounded-[20px] border border-border/60 bg-background/70 p-2.5 shadow-sm">
          {handoff.originalRequest.completed.length > 0 ? (
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Completed work</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
                {handoff.originalRequest.completed.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Pending work</span>
            <textarea
              className="mt-1 min-h-16 w-full resize-y rounded-2xl border border-border/70 bg-background/95 p-2.5 shadow-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-[#3370FF]/40 focus:ring-2 focus:ring-[#3370FF]/10"
              value={pending}
              onChange={(event) => setPending(event.target.value)}
            />
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Acceptance criteria</span>
            <textarea
              className="mt-1 min-h-16 w-full resize-y rounded-2xl border border-border/70 bg-background/95 p-2.5 shadow-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-[#3370FF]/40 focus:ring-2 focus:ring-[#3370FF]/10"
              value={criteria}
              onChange={(event) => setCriteria(event.target.value)}
            />
          </label>
        </div>

        <div className="space-y-2 rounded-[20px] border border-border/60 bg-background/70 p-2.5 shadow-sm">
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Receiving agent</span>
            <select
              className="mt-1 h-9 w-full rounded-2xl border border-border/70 bg-background/95 px-2.5 text-xs shadow-sm outline-none transition focus:border-[#3370FF]/40 focus:ring-2 focus:ring-[#3370FF]/10"
              value={resolvedToAgentId}
              onChange={(event) => setResolvedToAgentId(event.target.value)}
            >
              <option value="">Select agent</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Instructions</span>
            <textarea
              className="mt-1 min-h-16 w-full resize-y rounded-2xl border border-border/70 bg-background/95 p-2.5 shadow-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-[#3370FF]/40 focus:ring-2 focus:ring-[#3370FF]/10"
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
            />
          </label>
        </div>
      </div>

      {error ? <div className="mt-2 text-[11px] text-destructive">{error}</div> : null}

      <div className="mt-2 flex justify-end gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!!busy || stale}
          onClick={() => resolve('reject')}
          className="h-7 rounded-full px-2.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30"
        >
          {busy === 'reject' ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
          Reject
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!!busy || stale || !resolvedToAgentId}
          onClick={() => resolve('approve')}
          className="h-7 rounded-full bg-[#3370FF] px-2.5 text-white hover:bg-[#2860e5]"
        >
          {busy === 'approve' ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          Approve
        </Button>
      </div>
    </section>
  )
}

function lines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function agentIdentity(agents: Array<{ id: string; name: string }>, agentId: string): string {
  return agents.find((agent) => agent.id === agentId)?.name ?? agentId
}

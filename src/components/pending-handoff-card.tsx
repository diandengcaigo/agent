'use client'

import { Check, Loader2, X } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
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
  const sourceIdentity = agentIdentity(agents, handoff.fromAgentId)
  const targetIdentity = resolvedToAgentId ? agentIdentity(agents, resolvedToAgentId) : 'unassigned'
  const topRiskReason = handoff.systemRiskReasons[0]?.message ?? 'No structured risk reason recorded'

  async function resolve(action: 'approve' | 'reject') {
    setBusy(action)
    setError(null)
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
    setBusy(null)

    if (response.status === 409) {
      setError('This handoff was updated elsewhere. Refresh before trying again.')
      return
    }
    if (!response.ok) {
      setError(await response.text())
      return
    }
    onResolved(handoff.id, action === 'approve' ? 'dispatched' : 'rejected')
  }

  return (
    <section className="rounded-lg border bg-card px-3 py-2.5 text-xs shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-medium">{handoff.originalRequest.summary}</div>
          <dl className="mt-1 grid gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="inline font-medium text-foreground">From: </dt>
              <dd className="inline">{sourceIdentity}</dd>
            </div>
            <div className="min-w-0">
              <dt className="inline font-medium text-foreground">To: </dt>
              <dd className="inline">{targetIdentity}</dd>
            </div>
            <div className="min-w-0">
              <dt className="inline font-medium text-foreground">Risk: </dt>
              <dd className="inline">{handoff.systemRiskLevel}</dd>
            </div>
            <div className="min-w-0">
              <dt className="inline font-medium text-foreground">Reason: </dt>
              <dd className="inline">{topRiskReason}</dd>
            </div>
          </dl>
        </div>
        <span className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">
          {handoff.systemRiskLevel}
        </span>
      </div>

      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_180px]">
        <div className="min-w-0 space-y-2">
          {handoff.originalRequest.completed.length > 0 ? (
            <div>
              <div className="text-[11px] text-muted-foreground">Completed work</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
                {handoff.originalRequest.completed.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <label className="block">
            <span className="text-[11px] text-muted-foreground">Pending work</span>
            <textarea
              className="mt-1 min-h-16 w-full resize-y rounded-md border bg-background p-2"
              value={pending}
              onChange={(event) => setPending(event.target.value)}
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-muted-foreground">Acceptance criteria</span>
            <textarea
              className="mt-1 min-h-16 w-full resize-y rounded-md border bg-background p-2"
              value={criteria}
              onChange={(event) => setCriteria(event.target.value)}
            />
          </label>
        </div>

        <div className="space-y-2">
          <label className="block">
            <span className="text-[11px] text-muted-foreground">Receiving agent</span>
            <select
              className="mt-1 h-8 w-full rounded-md border bg-background px-2 text-xs"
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
            <span className="text-[11px] text-muted-foreground">Instructions</span>
            <textarea
              className="mt-1 min-h-16 w-full resize-y rounded-md border bg-background p-2"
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
          disabled={!!busy}
          onClick={() => resolve('reject')}
          className="h-7 px-2.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30"
        >
          {busy === 'reject' ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
          Reject
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!!busy || !resolvedToAgentId}
          onClick={() => resolve('approve')}
          className="h-7 bg-[#3370FF] px-2.5 text-white hover:bg-[#2860e5]"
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

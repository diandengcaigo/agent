'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'

import { ConsolePageShell } from '@/components/console-page-shell'

type ProjectSnapshot = {
  id: string
  name: string
  goal: string
}

type DecisionEntry = {
  id: string
  title: string
  category: 'scope' | 'release' | 'staffing' | 'risk' | 'escalation' | 'architecture' | 'ops'
  authorityBoundary: string
  ownerId: string
  riskLevel: 'low' | 'medium' | 'high'
  evidence: string[]
  rollbackPlan: string
  escalationTier: number
  decisionStatus: 'PROPOSED' | 'APPROVED' | 'DELEGATED' | 'ESCALATED'
  decisionReason: string | null
  version: number
}

type DecisionSnapshot = {
  entries: DecisionEntry[]
  readiness: {
    status: 'BLOCKED' | 'READY'
    reason: string | null
    totalEntries: number
    highRiskEntries: number
    missingEvidenceEntries: number
  }
}

type CreateForm = {
  title: string
  category: DecisionEntry['category']
  authorityBoundary: string
  ownerId: string
  riskLevel: DecisionEntry['riskLevel']
  evidence: string
  rollbackPlan: string
  escalationTier: string
  decisionStatus: DecisionEntry['decisionStatus']
  decisionReason: string
}

type UpdateForm = {
  id: string
  expectedVersion: string
  decisionStatus: 'APPROVED' | 'DELEGATED' | 'ESCALATED'
  decisionReason: string
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function ProjectDecisionLedgerPage({
  params,
}: {
  params?: Promise<{ id: string }>
}) {
  const [projectId, setProjectId] = useState('unknown')
  const [project, setProject] = useState<ProjectSnapshot | null>(null)
  const [snapshot, setSnapshot] = useState<DecisionSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [createForm, setCreateForm] = useState<CreateForm>({
    title: '',
    category: 'release',
    authorityBoundary: '',
    ownerId: '',
    riskLevel: 'medium',
    evidence: '',
    rollbackPlan: '',
    escalationTier: '1',
    decisionStatus: 'PROPOSED',
    decisionReason: '',
  })
  const [updateForm, setUpdateForm] = useState<UpdateForm>({
    id: '',
    expectedVersion: '',
    decisionStatus: 'APPROVED',
    decisionReason: '',
  })

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const resolvedParams = params ? await params : { id: 'unknown' }
        if (!active) return
        setProjectId(resolvedParams.id)

        const [projectResponse, ledgerResponse] = await Promise.all([
          fetch(`/api/projects/${encodeURIComponent(resolvedParams.id)}`),
          fetch(`/api/projects/${encodeURIComponent(resolvedParams.id)}/decision-ledger`),
        ])
        const projectPayload = (await projectResponse.json().catch(() => ({}))) as { project?: ProjectSnapshot; error?: string }
        const ledgerPayload = (await ledgerResponse.json().catch(() => ({}))) as { snapshot?: DecisionSnapshot; error?: string }
        if (!projectResponse.ok) throw new Error(projectPayload.error ?? projectResponse.statusText)
        if (!ledgerResponse.ok) throw new Error(ledgerPayload.error ?? ledgerResponse.statusText)
        setProject(projectPayload.project ?? null)
        setSnapshot(ledgerPayload.snapshot ?? null)
        const first = ledgerPayload.snapshot?.entries[0]
        if (first) {
          setUpdateForm({
            id: first.id,
            expectedVersion: String(first.version),
            decisionStatus: first.decisionStatus === 'PROPOSED' ? 'APPROVED' : first.decisionStatus,
            decisionReason: first.decisionReason ?? '',
          })
        }
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [params])

  const metrics = useMemo(() => {
    const readiness = snapshot?.readiness
    return [
      { label: 'Entries', value: String(readiness?.totalEntries ?? 0), detail: 'Decision ledger entries' },
      { label: 'High risk', value: String(readiness?.highRiskEntries ?? 0), detail: 'High-risk decisions' },
      { label: 'Missing evidence', value: String(readiness?.missingEvidenceEntries ?? 0), detail: 'Missing evidence items' },
      { label: 'Readiness', value: readiness?.status ?? 'unknown', detail: readiness?.reason ?? 'Decision readiness snapshot' },
    ]
  }, [snapshot])

  async function refreshLedger() {
    const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/decision-ledger`)
    const payload = (await response.json().catch(() => ({}))) as { snapshot?: DecisionSnapshot; error?: string }
    if (!response.ok) throw new Error(payload.error ?? response.statusText)
    setSnapshot(payload.snapshot ?? null)
    const first = payload.snapshot?.entries[0]
    if (first) {
      setUpdateForm({
        id: first.id,
        expectedVersion: String(first.version),
        decisionStatus: first.decisionStatus === 'PROPOSED' ? 'APPROVED' : first.decisionStatus,
        decisionReason: first.decisionReason ?? '',
      })
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreating(true)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/decision-ledger`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: createForm.title.trim(),
          category: createForm.category,
          authorityBoundary: createForm.authorityBoundary.trim(),
          ownerId: createForm.ownerId.trim(),
          riskLevel: createForm.riskLevel,
          evidence: splitLines(createForm.evidence),
          rollbackPlan: createForm.rollbackPlan.trim(),
          escalationTier: Number.parseInt(createForm.escalationTier, 10),
          decisionStatus: createForm.decisionStatus,
          decisionReason: createForm.decisionReason.trim() || null,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { entry?: DecisionEntry; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      setCreateForm((current) => ({ ...current, title: '', evidence: '', rollbackPlan: '', decisionReason: '' }))
      await refreshLedger()
      const createdEntry = payload.entry
      if (createdEntry) {
        setUpdateForm({
          id: createdEntry.id,
          expectedVersion: String(createdEntry.version),
          decisionStatus: createdEntry.decisionStatus === 'PROPOSED' ? 'APPROVED' : createdEntry.decisionStatus,
          decisionReason: createdEntry.decisionReason ?? '',
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setCreating(false)
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUpdating(true)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/decision-ledger`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: updateForm.id.trim(),
          expectedVersion: Number.parseInt(updateForm.expectedVersion, 10),
          decisionStatus: updateForm.decisionStatus,
          decisionReason: updateForm.decisionReason.trim() || null,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { entry?: DecisionEntry; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      await refreshLedger()
      const updatedEntry = payload.entry
      if (updatedEntry) {
        setUpdateForm((current) => ({ ...current, expectedVersion: String(updatedEntry.version) }))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setUpdating(false)
    }
  }

  const selectedEntry = snapshot?.entries.find((entry) => entry.id === updateForm.id) ?? null

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={project ? `${project.name} decision ledger` : 'Project decision ledger'}
      description="Record approved decisions, risk boundaries, and rollback plans before execution continues."
      metrics={metrics}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}/requirements`, label: 'Back to requirements', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/epistemic`, label: 'Open epistemic ledger' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/decision-ledger`, label: 'Decision JSON' },
      ]}
      jumpLinks={[
        { href: '#create-decision', label: 'Create decision' },
        { href: '#update-decision', label: 'Update decision' },
        { href: '#decision-entries', label: 'Entries' },
      ]}
      chips={['decision-ledger', 'quality-gate', 'approval', 'rollback']}
      note="This surface turns risky or scope-defining decisions into durable project records."
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Create decision</div>
              <h2 className="mt-1 text-lg font-semibold">Add a durable decision ledger entry</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshLedger()}
                className="rounded-full border border-border/70 bg-background/80 px-3 py-1 text-[11px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Refresh
              </button>
              <div className="rounded-full border border-border/60 bg-background/70 px-3 py-1 text-[11px] text-muted-foreground">
                {loading ? 'Loading' : snapshot ? 'Ready' : 'Empty'}
              </div>
            </div>
          </div>

          <form id="create-decision" onSubmit={(event) => void handleCreate(event)} className="mt-4 grid gap-3">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Title</span>
                <input
                  value={createForm.title}
                  onChange={(event) => setCreateForm((current) => ({ ...current, title: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Category</span>
                <select
                  value={createForm.category}
                  onChange={(event) => setCreateForm((current) => ({ ...current, category: event.target.value as CreateForm['category'] }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                >
                  <option value="scope">scope</option>
                  <option value="release">release</option>
                  <option value="staffing">staffing</option>
                  <option value="risk">risk</option>
                  <option value="escalation">escalation</option>
                  <option value="architecture">architecture</option>
                  <option value="ops">ops</option>
                </select>
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Authority boundary</span>
                <input
                  value={createForm.authorityBoundary}
                  onChange={(event) => setCreateForm((current) => ({ ...current, authorityBoundary: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Owner id</span>
                <input
                  value={createForm.ownerId}
                  onChange={(event) => setCreateForm((current) => ({ ...current, ownerId: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Risk level</span>
                <select
                  value={createForm.riskLevel}
                  onChange={(event) => setCreateForm((current) => ({ ...current, riskLevel: event.target.value as CreateForm['riskLevel'] }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                >
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Escalation tier</span>
                <input
                  type="number"
                  min={1}
                  value={createForm.escalationTier}
                  onChange={(event) => setCreateForm((current) => ({ ...current, escalationTier: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Decision status</span>
                <select
                  value={createForm.decisionStatus}
                  onChange={(event) => setCreateForm((current) => ({ ...current, decisionStatus: event.target.value as CreateForm['decisionStatus'] }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                >
                  <option value="PROPOSED">PROPOSED</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="DELEGATED">DELEGATED</option>
                  <option value="ESCALATED">ESCALATED</option>
                </select>
              </label>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Evidence, one per line</span>
              <textarea
                value={createForm.evidence}
                onChange={(event) => setCreateForm((current) => ({ ...current, evidence: event.target.value }))}
                className="min-h-[92px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Rollback plan</span>
              <textarea
                value={createForm.rollbackPlan}
                onChange={(event) => setCreateForm((current) => ({ ...current, rollbackPlan: event.target.value }))}
                className="min-h-[92px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Decision reason</span>
              <textarea
                value={createForm.decisionReason}
                onChange={(event) => setCreateForm((current) => ({ ...current, decisionReason: event.target.value }))}
                className="min-h-[72px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              />
            </label>
            <button
              type="submit"
              disabled={creating}
              className="w-fit rounded-full border border-primary/20 bg-primary px-4 py-2 text-sm text-primary-foreground transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? 'Creating...' : 'Create decision'}
            </button>
          </form>
        </section>

        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Update decision</div>
          <h2 id="update-decision" className="mt-1 text-lg font-semibold">
            Promote or escalate an entry
          </h2>
          <form onSubmit={(event) => void handleUpdate(event)} className="mt-4 grid gap-3">
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Entry id</span>
              <select
                value={updateForm.id}
                onChange={(event) => {
                  const selected = snapshot?.entries.find((entry) => entry.id === event.target.value) ?? null
                  setUpdateForm((current) => ({
                    ...current,
                    id: event.target.value,
                    expectedVersion: selected ? String(selected.version) : current.expectedVersion,
                    decisionStatus:
                      selected && selected.decisionStatus !== 'PROPOSED'
                        ? selected.decisionStatus
                        : current.decisionStatus,
                    decisionReason: selected?.decisionReason ?? current.decisionReason,
                  }))
                }}
                className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              >
                <option value="">Select an entry</option>
                {snapshot?.entries.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Expected version</span>
                <input
                  value={updateForm.expectedVersion}
                  onChange={(event) => setUpdateForm((current) => ({ ...current, expectedVersion: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Decision status</span>
                <select
                  value={updateForm.decisionStatus}
                  onChange={(event) => setUpdateForm((current) => ({ ...current, decisionStatus: event.target.value as UpdateForm['decisionStatus'] }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                >
                  <option value="APPROVED">APPROVED</option>
                  <option value="DELEGATED">DELEGATED</option>
                  <option value="ESCALATED">ESCALATED</option>
                </select>
              </label>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Decision reason</span>
              <textarea
                value={updateForm.decisionReason}
                onChange={(event) => setUpdateForm((current) => ({ ...current, decisionReason: event.target.value }))}
                className="min-h-[92px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              />
            </label>
            <button
              type="submit"
              disabled={updating || !updateForm.id}
              className="w-fit rounded-full border border-border/70 bg-background/80 px-4 py-2 text-sm transition hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
            >
              {updating ? 'Updating...' : 'Update decision'}
            </button>
          </form>
          <div className="mt-4 rounded-2xl border border-border/60 bg-background/70 p-3 text-sm text-muted-foreground">
            {selectedEntry ? (
              <>
                <div className="font-medium text-foreground">{selectedEntry.title}</div>
                <div className="mt-1 text-xs">
                  Version {selectedEntry.version} · {selectedEntry.riskLevel} risk · {selectedEntry.decisionStatus}
                </div>
              </>
            ) : (
              'Select an entry to prefill the update form.'
            )}
          </div>
        </section>
      </div>

      <div id="decision-entries" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Decision entries</div>
          <div className="mt-3 space-y-3">
            {snapshot?.entries.length ? (
              snapshot.entries.map((entry) => (
                <article key={entry.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">{entry.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {entry.category} · {entry.ownerId} · tier {entry.escalationTier}
                      </div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                      {entry.riskLevel}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">{entry.authorityBoundary}</div>
                  <div className="mt-2 text-xs text-muted-foreground">Decision: {entry.decisionStatus}</div>
                  <div className="mt-2 text-xs text-muted-foreground">Rollback: {entry.rollbackPlan}</div>
                  {entry.evidence.length > 0 ? (
                    <div className="mt-2 text-xs text-muted-foreground">Evidence: {entry.evidence.join(' | ')}</div>
                  ) : (
                    <div className="mt-2 text-xs text-muted-foreground">No evidence recorded.</div>
                  )}
                  {entry.decisionReason ? <div className="mt-2 text-xs text-muted-foreground">Reason: {entry.decisionReason}</div> : null}
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No decision entries yet.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Readiness</div>
          <div className="mt-2 text-lg font-semibold">{snapshot?.readiness.status ?? 'unknown'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {snapshot?.readiness.reason ?? 'Decision ledger readiness snapshot unavailable'}
          </p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Total entries</dt>
              <dd className="text-right text-foreground">{snapshot?.readiness.totalEntries ?? 0}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>High-risk entries</dt>
              <dd className="text-right text-foreground">{snapshot?.readiness.highRiskEntries ?? 0}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Missing evidence</dt>
              <dd className="text-right text-foreground">{snapshot?.readiness.missingEvidenceEntries ?? 0}</dd>
            </div>
          </dl>
        </section>
      </div>

      {error ? (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}
    </ConsolePageShell>
  )
}

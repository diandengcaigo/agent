'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'

import { ConsolePageShell } from '@/components/console-page-shell'

type ProjectSnapshot = {
  id: string
  name: string
  goal: string
}

type EpistemicEntry = {
  id: string
  subjectType: string
  subjectKey: string
  statement: string
  kind: 'fact' | 'assumption' | 'unknown' | 'hypothesis'
  confidence: number
  status: 'open' | 'resolved' | 'rejected'
  calibrationState: 'uncalibrated' | 'calibrated' | 'overconfident' | 'underconfident'
  evidence: string[]
  unknownReason: string | null
  version: number
  createdAt: number
  updatedAt: number
}

type EpistemicCalibrationEvent = {
  id: string
  entryId: string
  outcome: 'confirmed' | 'disconfirmed' | 'mixed'
  observedConfidence: number
  delta: number
  calibrationState: 'uncalibrated' | 'calibrated' | 'overconfident' | 'underconfident'
  evidence: string[]
  notes: string | null
  createdAt: number
}

type EpistemicSnapshot = {
  project: ProjectSnapshot
  entries: EpistemicEntry[]
  calibrationEvents: EpistemicCalibrationEvent[]
  summary: {
    total: number
    open: number
    resolved: number
    rejected: number
    facts: number
    assumptions: number
    unknowns: number
    hypotheses: number
    uncalibrated: number
    calibrated: number
    overconfident: number
    underconfident: number
    unknownRegistryCount: number
    meanCalibrationDelta: number | null
    epistemicHealth: 'green' | 'amber' | 'red'
    unknownSubjects: string[]
  }
}

type EntryFormState = {
  subjectType: string
  subjectKey: string
  statement: string
  kind: EpistemicEntry['kind']
  confidence: string
  evidence: string
  rationale: string
  unknownReason: string
}

type CalibrationFormState = {
  entryId: string
  outcome: EpistemicCalibrationEvent['outcome']
  observedConfidence: string
  evidence: string
  notes: string
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function ProjectEpistemicPage({
  params,
}: {
  params?: Promise<{ id: string }>
}) {
  const [projectId, setProjectId] = useState('unknown')
  const [snapshot, setSnapshot] = useState<EpistemicSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [calibrating, setCalibrating] = useState(false)
  const [entryForm, setEntryForm] = useState<EntryFormState>({
    subjectType: 'project',
    subjectKey: 'launch-scope',
    statement: '',
    kind: 'assumption',
    confidence: '50',
    evidence: '',
    rationale: '',
    unknownReason: '',
  })
  const [calibrationForm, setCalibrationForm] = useState<CalibrationFormState>({
    entryId: '',
    outcome: 'confirmed',
    observedConfidence: '100',
    evidence: '',
    notes: '',
  })

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const resolvedParams = params ? await params : { id: 'unknown' }
        if (!active) return
        setProjectId(resolvedParams.id)

        const response = await fetch(`/api/projects/${encodeURIComponent(resolvedParams.id)}/epistemic-ledger`)
        const payload = (await response.json().catch(() => ({}))) as { snapshot?: EpistemicSnapshot; error?: string }
        if (!response.ok) {
          throw new Error(payload.error ?? response.statusText)
        }
        setSnapshot(payload.snapshot ?? null)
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
    const summary = snapshot?.summary
    const healthDetail = summary
      ? summary.meanCalibrationDelta === null
        ? 'No calibration data yet'
        : `Mean delta ${summary.meanCalibrationDelta.toFixed(1)}`
      : 'No calibration data yet'
    return [
      { label: 'Entries', value: String(summary?.total ?? 0), detail: 'Facts, assumptions, unknowns, hypotheses' },
      { label: 'Unknowns', value: String(summary?.unknownRegistryCount ?? 0), detail: 'Open unknown registry items' },
      { label: 'Assumptions', value: String(summary?.assumptions ?? 0), detail: 'Tracked assumptions' },
      { label: 'Health', value: summary?.epistemicHealth ?? 'unknown', detail: healthDetail },
    ]
  }, [snapshot])

  async function refreshSnapshot() {
    const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/epistemic-ledger`)
    const payload = (await response.json().catch(() => ({}))) as { snapshot?: EpistemicSnapshot; error?: string }
    if (!response.ok) {
      throw new Error(payload.error ?? response.statusText)
    }
    setSnapshot(payload.snapshot ?? null)
  }

  async function handleRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/epistemic-ledger`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          subjectType: entryForm.subjectType.trim(),
          subjectKey: entryForm.subjectKey.trim(),
          statement: entryForm.statement.trim(),
          kind: entryForm.kind,
          confidence: Number.parseInt(entryForm.confidence, 10),
          evidence: splitLines(entryForm.evidence),
          rationale: entryForm.rationale.trim() || null,
          unknownReason: entryForm.unknownReason.trim() || null,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { snapshot?: EpistemicSnapshot; error?: string }
      if (!response.ok) {
        throw new Error(payload.error ?? response.statusText)
      }
      setSnapshot(payload.snapshot ?? null)
      setEntryForm((current) => ({
        ...current,
        statement: '',
        evidence: '',
        rationale: '',
        unknownReason: '',
      }))
      if (payload.snapshot?.entries[0]) {
        setCalibrationForm((current) => ({ ...current, entryId: payload.snapshot?.entries[0].id ?? current.entryId }))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCalibrate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCalibrating(true)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/epistemic-ledger`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          entryId: calibrationForm.entryId.trim(),
          outcome: calibrationForm.outcome,
          observedConfidence: Number.parseInt(calibrationForm.observedConfidence, 10),
          evidence: splitLines(calibrationForm.evidence),
          notes: calibrationForm.notes.trim() || null,
          expectedVersion: snapshot?.entries.find((entry) => entry.id === calibrationForm.entryId)?.version,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { snapshot?: EpistemicSnapshot; error?: string }
      if (!response.ok) {
        throw new Error(payload.error ?? response.statusText)
      }
      setSnapshot(payload.snapshot ?? null)
      setCalibrationForm((current) => ({ ...current, evidence: '', notes: '' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setCalibrating(false)
    }
  }

  const selectedEntry = snapshot?.entries.find((entry) => entry.id === calibrationForm.entryId) ?? null

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={snapshot?.project.name ? `${snapshot.project.name} epistemic ledger` : 'Project epistemic ledger'}
      description="Track facts, assumptions, unknowns, and calibration drift before they contaminate planning."
      metrics={metrics}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}/requirements`, label: 'Back to requirements', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/audit`, label: 'Open audit timeline' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/epistemic-ledger`, label: 'Epistemic JSON' },
      ]}
      jumpLinks={[
        { href: '#record-entry', label: 'Record entry' },
        { href: '#calibrate-entry', label: 'Calibrate entry' },
        { href: '#entries', label: 'Entries' },
      ]}
      chips={['epistemic', 'assumptions', 'unknowns', 'calibration']}
      note="This surface is the operational assumption manager: it makes uncertainty explicit, then lets you calibrate it with evidence."
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Record entry</div>
              <h2 className="mt-1 text-lg font-semibold">Add fact, assumption, unknown, or hypothesis</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshSnapshot()}
                className="rounded-full border border-border/70 bg-background/80 px-3 py-1 text-[11px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Refresh
              </button>
              <div className="rounded-full border border-border/60 bg-background/70 px-3 py-1 text-[11px] text-muted-foreground">
                {loading ? 'Loading' : snapshot ? 'Ready' : 'Empty'}
              </div>
            </div>
          </div>

          <form id="record-entry" onSubmit={(event) => void handleRecord(event)} className="mt-4 grid gap-3">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Subject type</span>
                <input
                  value={entryForm.subjectType}
                  onChange={(event) => setEntryForm((current) => ({ ...current, subjectType: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Subject key</span>
                <input
                  value={entryForm.subjectKey}
                  onChange={(event) => setEntryForm((current) => ({ ...current, subjectKey: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Statement</span>
              <textarea
                value={entryForm.statement}
                onChange={(event) => setEntryForm((current) => ({ ...current, statement: event.target.value }))}
                className="min-h-[108px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                placeholder="Capture the statement you want to track."
              />
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Kind</span>
                <select
                  value={entryForm.kind}
                  onChange={(event) => setEntryForm((current) => ({ ...current, kind: event.target.value as EpistemicEntry['kind'] }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                >
                  <option value="assumption">assumption</option>
                  <option value="fact">fact</option>
                  <option value="unknown">unknown</option>
                  <option value="hypothesis">hypothesis</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Confidence</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={entryForm.confidence}
                  onChange={(event) => setEntryForm((current) => ({ ...current, confidence: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Unknown reason</span>
                <input
                  value={entryForm.unknownReason}
                  onChange={(event) => setEntryForm((current) => ({ ...current, unknownReason: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Evidence, one per line</span>
              <textarea
                value={entryForm.evidence}
                onChange={(event) => setEntryForm((current) => ({ ...current, evidence: event.target.value }))}
                className="min-h-[96px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Rationale</span>
              <textarea
                value={entryForm.rationale}
                onChange={(event) => setEntryForm((current) => ({ ...current, rationale: event.target.value }))}
                className="min-h-[88px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-fit rounded-full border border-primary/20 bg-primary px-4 py-2 text-sm text-primary-foreground transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Recording...' : 'Record entry'}
            </button>
          </form>
        </section>

        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Calibration</div>
          <h2 id="calibrate-entry" className="mt-1 text-lg font-semibold">
            Calibrate an existing entry
          </h2>
          <form onSubmit={(event) => void handleCalibrate(event)} className="mt-4 grid gap-3">
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Entry id</span>
              <select
                value={calibrationForm.entryId}
                onChange={(event) => setCalibrationForm((current) => ({ ...current, entryId: event.target.value }))}
                className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              >
                <option value="">Select an entry</option>
                {snapshot?.entries.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.kind} · {entry.subjectType}:{entry.subjectKey}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Outcome</span>
                <select
                  value={calibrationForm.outcome}
                  onChange={(event) => setCalibrationForm((current) => ({ ...current, outcome: event.target.value as CalibrationFormState['outcome'] }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                >
                  <option value="confirmed">confirmed</option>
                  <option value="disconfirmed">disconfirmed</option>
                  <option value="mixed">mixed</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Observed confidence</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={calibrationForm.observedConfidence}
                  onChange={(event) => setCalibrationForm((current) => ({ ...current, observedConfidence: event.target.value }))}
                  className="rounded-xl border border-border/70 bg-background/80 px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Expected version</span>
                <input
                  value={selectedEntry ? String(selectedEntry.version) : ''}
                  readOnly
                  className="rounded-xl border border-border/70 bg-muted px-3 py-2 text-muted-foreground"
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Evidence, one per line</span>
              <textarea
                value={calibrationForm.evidence}
                onChange={(event) => setCalibrationForm((current) => ({ ...current, evidence: event.target.value }))}
                className="min-h-[96px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Notes</span>
              <textarea
                value={calibrationForm.notes}
                onChange={(event) => setCalibrationForm((current) => ({ ...current, notes: event.target.value }))}
                className="min-h-[88px] rounded-xl border border-border/70 bg-background/80 px-3 py-2"
              />
            </label>
            <button
              type="submit"
              disabled={calibrating || !calibrationForm.entryId}
              className="w-fit rounded-full border border-border/70 bg-background/80 px-4 py-2 text-sm transition hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
            >
              {calibrating ? 'Calibrating...' : 'Calibrate entry'}
            </button>
          </form>
          <div className="mt-4 rounded-2xl border border-border/60 bg-background/70 p-3 text-sm text-muted-foreground">
            {selectedEntry ? (
              <>
                <div className="font-medium text-foreground">{selectedEntry.statement}</div>
                <div className="mt-1 text-xs">Version {selectedEntry.version} · {selectedEntry.calibrationState}</div>
              </>
            ) : (
              'Choose an entry to calibrate.'
            )}
          </div>
        </section>
      </div>

      <div id="entries" className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Entries</div>
          <div className="mt-3 space-y-3">
            {snapshot?.entries.length ? (
              snapshot.entries.map((entry) => (
                <article key={entry.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">{entry.statement}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {entry.kind} · {entry.subjectType}:{entry.subjectKey} · confidence {entry.confidence}
                      </div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                      {entry.calibrationState}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    Status {entry.status} · version {entry.version}
                  </div>
                  {entry.evidence.length > 0 ? (
                    <div className="mt-2 text-xs text-muted-foreground">Evidence: {entry.evidence.join(' | ')}</div>
                  ) : null}
                  {entry.unknownReason ? (
                    <div className="mt-2 text-xs text-muted-foreground">Unknown reason: {entry.unknownReason}</div>
                  ) : null}
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No epistemic entries yet.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Calibration events</div>
          <div className="mt-3 space-y-3">
            {snapshot?.calibrationEvents.length ? (
              snapshot.calibrationEvents.map((event) => (
                <article key={event.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">{event.outcome}</div>
                      <div className="mt-1 text-xs text-muted-foreground">Entry {event.entryId}</div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                      {event.calibrationState}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    Observed {event.observedConfidence} · delta {event.delta}
                  </div>
                  {event.evidence.length > 0 ? (
                    <div className="mt-2 text-xs text-muted-foreground">Evidence: {event.evidence.join(' | ')}</div>
                  ) : null}
                  {event.notes ? <div className="mt-2 text-xs text-muted-foreground">{event.notes}</div> : null}
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No calibration events yet.
              </div>
            )}
          </div>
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

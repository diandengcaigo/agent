'use client'

import { useState } from 'react'

import type { ProjectSideEffectLedgerSummary } from '@/server/project-side-effect-ledger'

type ProjectSideEffectLedgerPanelProps = {
  projectId: string
  summary: ProjectSideEffectLedgerSummary | null
  title?: string
}

export function ProjectSideEffectLedgerPanel({
  projectId,
  summary,
  title = 'Side effects / compensation',
}: ProjectSideEffectLedgerPanelProps) {
  const [snapshot, setSnapshot] = useState<ProjectSideEffectLedgerSummary | null>(summary)
  const [busyEffectId, setBusyEffectId] = useState<string | null>(null)
  const [reason, setReason] = useState('manual recovery')
  const [error, setError] = useState<string | null>(null)

  async function recover(effectId: string): Promise<void> {
    setBusyEffectId(effectId)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/side-effects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ effectId, reason }),
      })
      const payload = (await response.json().catch(() => null)) as
        | { summary?: ProjectSideEffectLedgerSummary; error?: string }
        | null
      if (!response.ok) {
        throw new Error(payload?.error ?? `Failed to compensate side effect (${response.status})`)
      }
      setSnapshot(payload?.summary ?? null)
    } catch (recoverError) {
      setError(recoverError instanceof Error ? recoverError.message : 'Failed to compensate side effect')
    } finally {
      setBusyEffectId(null)
    }
  }

  const activeSummary = snapshot ?? summary

  return (
    <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
      <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{title}</div>
      <div className="mt-2 text-lg font-semibold">{activeSummary?.status ?? 'unknown'}</div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {activeSummary?.current ?? 'No side-effect summary loaded yet.'}
      </p>

      <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
        <div className="flex items-center justify-between gap-3">
          <dt>Conversation</dt>
          <dd className="text-right text-foreground">{activeSummary?.conversationId ?? 'None'}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt>Run</dt>
          <dd className="text-right text-foreground">{activeSummary?.runId ?? 'None'}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt>Recoverable</dt>
          <dd className="text-right text-foreground">{activeSummary?.recoverableSideEffects.length ?? 0}</dd>
        </div>
      </dl>

      <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-muted-foreground">
        Compensation reason
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="mt-2 w-full rounded-2xl border border-border/60 bg-background/80 px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary/40"
          placeholder="manual recovery"
        />
      </label>

      {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {(activeSummary?.affectedFiles ?? []).map((file) => (
          <span key={file} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
            {file}
          </span>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        {(activeSummary?.sideEffects ?? []).slice(0, 6).map((effect) => (
          <article key={effect.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium">{effect.subject}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {effect.kind} · {effect.state} · {effect.compensationState}
                </div>
              </div>
              {effect.recoverable ? (
                <button
                  type="button"
                  onClick={() => void recover(effect.id)}
                  disabled={busyEffectId === effect.id}
                  className="rounded-full border border-primary/20 bg-primary px-3 py-1.5 text-xs text-primary-foreground transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyEffectId === effect.id ? 'Recovering…' : 'Compensate'}
                </button>
              ) : null}
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              {effect.affectedFile ? `Affected file: ${effect.affectedFile}` : 'No affected file recorded.'}
              {effect.error ? ` · Error: ${effect.error}` : ''}
            </div>
          </article>
        ))}
        {activeSummary?.sideEffects.length ? null : (
          <div className="rounded-2xl border border-dashed border-border/70 px-3 py-2 text-sm text-muted-foreground">
            No side effects recorded for this project conversation yet.
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={`/api/projects/${encodeURIComponent(projectId)}/side-effects`}
          className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          Open side-effect JSON
        </a>
      </div>
    </section>
  )
}

'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Loader2, Sparkles, ArrowLeftRight } from 'lucide-react'

import { ConsolePageShell } from '@/components/console-page-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

type CreatedProject = {
  id: string
  name: string
  goal: string
}

export default function ProjectCreateWizardPage() {
  const router = useRouter()
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [primaryConversationId, setPrimaryConversationId] = useState('')
  const [autonomyLevel, setAutonomyLevel] = useState('1')
  const [budgetTokens, setBudgetTokens] = useState('')
  const [budgetCostMicros, setBudgetCostMicros] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdProject, setCreatedProject] = useState<CreatedProject | null>(null)

  const nameTrimmed = name.trim()
  const goalTrimmed = goal.trim()
  const canAdvance = nameTrimmed.length > 0 && goalTrimmed.length > 0
  const canCreate = canAdvance && !creating

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!canAdvance) {
      setError('Project name and goal are required.')
      return
    }

    setCreating(true)
    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameTrimmed,
          goal: goalTrimmed,
          primaryConversationId: primaryConversationId.trim() || null,
          autonomyLevel: Number.parseInt(autonomyLevel, 10),
          budgetTokens: budgetTokens.trim() ? Number.parseInt(budgetTokens, 10) : null,
          budgetCostMicros: budgetCostMicros.trim() ? Number.parseInt(budgetCostMicros, 10) : null,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { project?: CreatedProject; error?: string }
      if (!response.ok) {
        throw new Error(payload.error ?? response.statusText)
      }
      if (!payload.project) {
        throw new Error('Project creation returned no project record.')
      }
      setCreatedProject(payload.project)
      router.push(`/projects/${encodeURIComponent(payload.project.id)}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setCreating(false)
    }
  }

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title="Project creation wizard"
      description="Create a new PAAC project with a guided two-step flow."
      metrics={[
        { label: 'Step', value: `${step}/2`, detail: step === 1 ? 'Define the project' : 'Confirm settings' },
        { label: 'Name', value: nameTrimmed || 'Unset', detail: 'Required' },
        { label: 'Goal', value: goalTrimmed ? 'Set' : 'Unset', detail: goalTrimmed || 'Describe the project outcome' },
        { label: 'Optional settings', value: `${[primaryConversationId, budgetTokens, budgetCostMicros].filter((item) => item.trim()).length}`, detail: 'Conversation and budget fields' },
      ]}
      actions={[
        { href: '/management', label: 'Back to management', tone: 'primary' },
        { href: '/projects', label: 'Project index' },
      ]}
      chips={['project creation', 'wizard', 'p0 entrypoint']}
      note="This wizard keeps the project entry flow explicit, then hands you off to the project dashboard once the project is created."
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <section className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Step {step}</div>
              <h2 className="mt-1 text-lg font-semibold">{step === 1 ? 'Project intent' : 'Optional settings'}</h2>
            </div>
            <div className="rounded-full border border-border/60 bg-background/70 px-3 py-1 text-[11px] text-muted-foreground">
              Two-step wizard
            </div>
          </div>

          {step === 1 ? (
            <div className="mt-4 grid gap-4">
              <label className="grid gap-2 text-sm">
                <span className="text-muted-foreground">Project name</span>
                <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Todo app delivery" />
              </label>
              <label className="grid gap-2 text-sm">
                <span className="text-muted-foreground">Project goal</span>
                <Textarea
                  value={goal}
                  onChange={(event) => setGoal(event.target.value)}
                  placeholder="Ship a todo app with tests, preview, and recovery evidence."
                  className="min-h-[160px]"
                />
              </label>
            </div>
          ) : (
            <div className="mt-4 grid gap-4">
              <label className="grid gap-2 text-sm">
                <span className="text-muted-foreground">Primary conversation id</span>
                <Input
                  value={primaryConversationId}
                  onChange={(event) => setPrimaryConversationId(event.target.value)}
                  placeholder="conv_123 or leave blank"
                />
              </label>
              <div className="grid gap-4 md:grid-cols-3">
                <label className="grid gap-2 text-sm">
                  <span className="text-muted-foreground">Autonomy level</span>
                  <Input
                    type="number"
                    min={0}
                    max={3}
                    value={autonomyLevel}
                    onChange={(event) => setAutonomyLevel(event.target.value)}
                  />
                </label>
                <label className="grid gap-2 text-sm">
                  <span className="text-muted-foreground">Budget tokens</span>
                  <Input
                    type="number"
                    min={0}
                    value={budgetTokens}
                    onChange={(event) => setBudgetTokens(event.target.value)}
                    placeholder="optional"
                  />
                </label>
                <label className="grid gap-2 text-sm">
                  <span className="text-muted-foreground">Budget cost micros</span>
                  <Input
                    type="number"
                    min={0}
                    value={budgetCostMicros}
                    onChange={(event) => setBudgetCostMicros(event.target.value)}
                    placeholder="optional"
                  />
                </label>
              </div>
            </div>
          )}

          {error ? (
            <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              <ArrowLeftRight className="size-4" />
              Back
            </Button>
            <div className="flex flex-wrap gap-2">
              {step === 2 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  disabled={creating}
                >
                  Edit intent
                </Button>
              ) : null}
              {step === 1 ? (
                <Button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={!canAdvance}
                >
                  Next
                </Button>
              ) : (
                <Button type="submit" disabled={!canCreate}>
                  {creating ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  Create project
                </Button>
              )}
            </div>
          </div>
        </section>

        <aside className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Preview</div>
          <div className="mt-2 text-lg font-semibold">{nameTrimmed || 'Untitled project'}</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {goalTrimmed || 'Describe the project goal on the left to see the preview update.'}
          </p>
          <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <dt>Primary conversation</dt>
              <dd className="text-right text-foreground">{primaryConversationId.trim() || 'None'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Autonomy</dt>
              <dd className="text-right text-foreground">{autonomyLevel || '1'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Budget tokens</dt>
              <dd className="text-right text-foreground">{budgetTokens.trim() || 'Unlimited'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>Budget cost</dt>
              <dd className="text-right text-foreground">{budgetCostMicros.trim() || 'Unlimited'}</dd>
            </div>
          </dl>
          {createdProject ? (
            <div className="mt-4 rounded-2xl border border-border/60 bg-background/70 p-3 text-sm">
              Created {createdProject.name} as {createdProject.id}
            </div>
          ) : null}
        </aside>
      </form>
    </ConsolePageShell>
  )
}

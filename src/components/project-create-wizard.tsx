'use client'

import { AlertTriangle, ArrowRight, Bot, CheckCircle2, FolderKanban, LayoutTemplate, Loader2, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

interface ConversationOption {
  id: string
  title: string
}

const AUTONOMY_LABELS: Record<number, string> = {
  0: '手动主导',
  1: '建议后执行',
  2: '受控自动化',
  3: '高自动化',
}

export function ProjectCreateWizard({ conversations }: { conversations: ConversationOption[] }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [scope, setScope] = useState('')
  const [technicalPreference, setTechnicalPreference] = useState('')
  const [autonomyLevel, setAutonomyLevel] = useState(1)
  const [budgetTokens, setBudgetTokens] = useState('')
  const [budgetCostMicros, setBudgetCostMicros] = useState('')
  const [primaryConversationId, setPrimaryConversationId] = useState('')
  const [riskConfirmed, setRiskConfirmed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const intakeSummary = useMemo(() => {
    const lines = [
      `Goal: ${goal.trim() || '未填写'}`,
      `Scope: ${scope.trim() || '未填写'}`,
      `Technical preference: ${technicalPreference.trim() || '未填写'}`,
      `Autonomy: ${AUTONOMY_LABELS[autonomyLevel] ?? String(autonomyLevel)}`,
      `Budget tokens: ${budgetTokens.trim() || '未填写'}`,
      `Budget cost micros: ${budgetCostMicros.trim() || '未填写'}`,
      riskConfirmed ? 'Risk acknowledgement: confirmed' : 'Risk acknowledgement: pending',
    ]
    return lines.join('\n')
  }, [autonomyLevel, budgetCostMicros, budgetTokens, goal, riskConfirmed, scope, technicalPreference])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('请填写项目名称。')
      return
    }
    if (!goal.trim()) {
      setError('请填写项目目标。')
      return
    }
    if (!riskConfirmed) {
      setError('请先确认预算和风险。')
      return
    }

    setBusy(true)
    try {
      const payload = {
        name: name.trim(),
        goal: buildGoalDocument(goal, scope, technicalPreference, intakeSummary),
        primaryConversationId: primaryConversationId.trim() || null,
        autonomyLevel,
        budgetTokens: parseOptionalInteger(budgetTokens),
        budgetCostMicros: parseOptionalInteger(budgetCostMicros),
      }
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = (await response.json().catch(() => ({}))) as { project?: { id: string }; error?: string }
      if (!response.ok) {
        throw new Error(body.error ?? response.statusText)
      }
      const projectId = body.project?.id
      if (!projectId) {
        throw new Error('创建项目后未返回 project id。')
      }
      router.push(`/projects/${projectId}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleGoldenPathSeed() {
    setError(null)
    setBusy(true)
    try {
      const response = await fetch('/api/projects/golden-path', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim() || undefined,
          goal: goal.trim() || undefined,
          primaryConversationId: primaryConversationId.trim() || null,
          createdBy: 'local-user',
        }),
      })
      const body = (await response.json().catch(() => ({}))) as { project?: { id: string }; error?: string }
      if (!response.ok) throw new Error(body.error ?? response.statusText)
      const projectId = body.project?.id
      if (!projectId) throw new Error('创建黄金路径项目后未返回 project id。')
      router.push(`/projects/${projectId}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderKanban className="size-4 text-primary" />
            Project intake
          </CardTitle>
          <CardDescription>
            把项目目标、范围、技术偏好、自动化等级和预算一次性收口到可执行的项目记录里。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Project name" helper="例如：Todo Web App 重构">
                <Input value={name} onChange={(event) => setName(event.currentTarget.value)} placeholder="Project name" />
              </Field>
              <Field label="Primary conversation" helper="可选，关联现有会话作为默认上下文。">
                <select
                  value={primaryConversationId}
                  onChange={(event) => setPrimaryConversationId(event.currentTarget.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  <option value="">No linked conversation</option>
                  {conversations.map((conversation) => (
                    <option key={conversation.id} value={conversation.id}>
                      {conversation.title}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Project goal" helper="一句话说明这个项目要完成什么。">
              <Textarea
                value={goal}
                onChange={(event) => setGoal(event.currentTarget.value)}
                placeholder="Describe the desired outcome..."
                className="min-h-28"
              />
            </Field>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Scope notes" helper="当前版本先记录范围，不强行拆成单独实体。">
                <Textarea
                  value={scope}
                  onChange={(event) => setScope(event.currentTarget.value)}
                  placeholder="In scope / out of scope / constraints"
                  className="min-h-28"
                />
              </Field>
              <Field label="Technical preferences" helper="例如：Next.js, SQLite, minimal client state, avoid SDK direct side effects.">
                <Textarea
                  value={technicalPreference}
                  onChange={(event) => setTechnicalPreference(event.currentTarget.value)}
                  placeholder="Preferred stack, constraints, integration style..."
                  className="min-h-28"
                />
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Autonomy level" helper="0-3">
                <select
                  value={autonomyLevel}
                  onChange={(event) => setAutonomyLevel(Number(event.currentTarget.value))}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  <option value={0}>0 · 手动主导</option>
                  <option value={1}>1 · 建议后执行</option>
                  <option value={2}>2 · 受控自动化</option>
                  <option value={3}>3 · 高自动化</option>
                </select>
              </Field>
              <Field label="Budget tokens" helper="可选，整数。">
                <Input value={budgetTokens} onChange={(event) => setBudgetTokens(event.currentTarget.value)} placeholder="50000" inputMode="numeric" />
              </Field>
              <Field label="Budget cost micros" helper="可选，整数。">
                <Input
                  value={budgetCostMicros}
                  onChange={(event) => setBudgetCostMicros(event.currentTarget.value)}
                  placeholder="1000000"
                  inputMode="numeric"
                />
              </Field>
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-sm">
              <input
                type="checkbox"
                checked={riskConfirmed}
                onChange={(event) => setRiskConfirmed(event.currentTarget.checked)}
                className="mt-1 size-4 rounded border-input"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-medium text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="size-4" />
                  Budget and risk confirmation
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  我确认当前预算和风险可接受，并允许系统把这个项目作为后续执行入口。
                </span>
              </span>
            </label>

            {error ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={busy} className="min-w-32">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
                Create project
              </Button>
              <Button type="button" variant="outline" onClick={() => void handleGoldenPathSeed()} disabled={busy}>
                Seed golden path
              </Button>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-4" />
                创建后会直接进入项目详情页。
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LayoutTemplate className="size-4 text-primary" />
              Intake summary
            </CardTitle>
            <CardDescription>提交前会把这些信息打包写进项目目标记录。</CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-lg border bg-muted/20 p-3 text-xs leading-5 text-muted-foreground">
              {intakeSummary}
            </pre>
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="size-4 text-primary" />
              Current contract
            </CardTitle>
            <CardDescription>当前版本先收口到可执行的核心字段，后续再拆分为独立实体。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <CheckCircle2 className="size-4 text-emerald-600" />
            <p>项目名称、目标、自动化等级、预算和风险确认会先进入 persisted project row。</p>
            <p className="text-xs text-muted-foreground">
              Scope / technical preference 会先作为结构化 intake summary 展示在详情页，避免丢失上下文。
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Field({
  label,
  helper,
  children,
}: {
  label: string
  helper?: string
  children: React.ReactNode
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      <span>{label}</span>
      {children}
      {helper ? <span className="text-xs font-normal text-muted-foreground">{helper}</span> : null}
    </label>
  )
}

function buildGoalDocument(goal: string, scope: string, technicalPreference: string, summary: string): string {
  return [
    `# Project goal`,
    goal.trim(),
    '',
    `## Scope notes`,
    scope.trim() || 'Not provided.',
    '',
    `## Technical preferences`,
    technicalPreference.trim() || 'Not provided.',
    '',
    `## Intake summary`,
    summary,
  ].join('\n')
}

function parseOptionalInteger(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null
}

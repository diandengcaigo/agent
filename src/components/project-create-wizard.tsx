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

/** Project type presets */
const PROJECT_TYPES = [
  { value: 'todo-app', label: 'Todo App', description: '待办事项应用 — 创建、管理、跟踪日常任务，包含列表、过滤和排序等功能。' },
  { value: 'landing-page', label: 'Landing Page', description: '落地页 — 产品介绍、品牌展示或营销推广页面，注重视觉设计和转化路径。' },
] as const

const AUTONOMY_LABELS: Record<number, { label: string; description: string }> = {
  0: { label: '手动主导', description: '每个步骤都需要你手动确认，AI 只提供建议。' },
  1: { label: '建议后执行', description: 'AI 给出建议方案，你确认后才执行。' },
  2: { label: '受控自动化', description: 'AI 自动执行常规步骤，高风险操作仍需要你审批。' },
  3: { label: '高自动化', description: 'AI 自动规划和执行，你只需关注最终结果和关键决策。' },
}

export function ProjectCreateWizard({
  conversations,
  initialName = '',
  initialGoal = '',
  initialStylePreference = '',
  initialAcceptanceCriteria = '',
}: {
  conversations: ConversationOption[]
  initialName?: string
  initialGoal?: string
  initialStylePreference?: string
  initialAcceptanceCriteria?: string
}) {
  const router = useRouter()

  // --- Simplified form fields ---
  const [name, setName] = useState(initialName)
  const [projectType, setProjectType] = useState('todo-app')
  const [goal, setGoal] = useState(initialGoal)
  const [stylePreference, setStylePreference] = useState(initialStylePreference)
  const [acceptanceCriteria, setAcceptanceCriteria] = useState(initialAcceptanceCriteria)
  const [autonomyLevel, setAutonomyLevel] = useState(1)
  const [primaryConversationId, setPrimaryConversationId] = useState('')
  const [riskConfirmed, setRiskConfirmed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const intakeSummary = useMemo(() => {
    const typeLabel = PROJECT_TYPES.find((t) => t.value === projectType)?.label ?? projectType
    const lines = [
      `Type: ${typeLabel}`,
      `Goal: ${goal.trim() || '未填写'}`,
      `Style: ${stylePreference.trim() || '未填写'}`,
      `Acceptance: ${acceptanceCriteria.trim() || '未填写'}`,
      `Autonomy (${autonomyLevel}): ${AUTONOMY_LABELS[autonomyLevel]?.label ?? String(autonomyLevel)}`,
      riskConfirmed ? 'Risk acknowledgement: confirmed' : 'Risk acknowledgement: pending',
    ]
    return lines.join('\n')
  }, [projectType, goal, stylePreference, acceptanceCriteria, autonomyLevel, riskConfirmed])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('请填写项目名称。')
      return
    }
    if (!goal.trim()) {
      setError('请填写项目目标描述。')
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
        goal: buildGoalDocument(goal, projectType, stylePreference, acceptanceCriteria, intakeSummary),
        primaryConversationId: primaryConversationId.trim() || null,
        autonomyLevel,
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
            填写项目基本信息，AI 会根据你的描述自动规划项目结构和执行方案。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
            {/* Row 1: Name + Type */}
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="项目名称"
                helper="给你的项目起个名字，例如「个人博客系统」或「电商后台」。"
              >
                <Input
                  value={name}
                  onChange={(event) => setName(event.currentTarget.value)}
                  placeholder="例如：个人博客系统"
                />
              </Field>
              <Field
                label="项目类型"
                helper="选择项目类型，AI 会根据类型预设合适的模板和工具链。"
              >
                <select
                  value={projectType}
                  onChange={(event) => setProjectType(event.currentTarget.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  {PROJECT_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-muted-foreground">
                  {PROJECT_TYPES.find((t) => t.value === projectType)?.description}
                </p>
              </Field>
            </div>

            {/* Row 2: Goal */}
            <Field
              label="目标描述"
              helper="用一两句话说清楚这个项目要完成什么核心目标。描述越清晰，AI 生成的计划越精准。"
            >
              <Textarea
                value={goal}
                onChange={(event) => setGoal(event.currentTarget.value)}
                placeholder="例如：构建一个支持 Markdown 编辑、标签分类和全文搜索的个人博客系统。"
                className="min-h-28"
              />
            </Field>

            {/* Row 3: Style + Acceptance */}
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="风格偏好"
                helper="你希望的 UI 风格、技术栈偏好或设计约束。留空则 AI 使用默认风格。"
              >
                <Textarea
                  value={stylePreference}
                  onChange={(event) => setStylePreference(event.currentTarget.value)}
                  placeholder="例如：极简风格、Tailwind CSS、浅色主题、响应式设计。"
                  className="min-h-24"
                />
              </Field>
              <Field
                label="验收标准"
                helper="项目完成后需要满足哪些条件？列出关键功能和交付标准。"
              >
                <Textarea
                  value={acceptanceCriteria}
                  onChange={(event) => setAcceptanceCriteria(event.currentTarget.value)}
                  placeholder={`例如：\n1. 用户可以注册和登录\n2. 支持文章的 CRUD 操作\n3. 响应式布局适配移动端`}
                  className="min-h-24"
                />
              </Field>
            </div>

            {/* Row 4: Autonomy Level + Conversation */}
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="自动化级别"
                helper="控制 AI 在多大程度上可以自主执行操作，无需你逐一手动确认。"
              >
                <select
                  value={autonomyLevel}
                  onChange={(event) => setAutonomyLevel(Number(event.currentTarget.value))}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  {Object.entries(AUTONOMY_LABELS).map(([level, info]) => (
                    <option key={level} value={level}>
                      {level} · {info.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-muted-foreground">
                  {AUTONOMY_LABELS[autonomyLevel]?.description}
                </p>
              </Field>
              <Field
                label="关联对话 (可选)"
                helper="可选的，关联一个已有的会话作为项目的默认上下文。"
              >
                <select
                  value={primaryConversationId}
                  onChange={(event) => setPrimaryConversationId(event.currentTarget.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  <option value="">不关联对话</option>
                  {conversations.map((conversation) => (
                    <option key={conversation.id} value={conversation.id}>
                      {conversation.title}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {/* Risk confirmation */}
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
                  确认并创建项目
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  我确认上述信息准确，并允许系统根据项目描述自动规划和执行后续步骤。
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
                创建项目
              </Button>
              <Button type="button" variant="outline" onClick={() => void handleGoldenPathSeed()} disabled={busy}>
                Seed golden path
              </Button>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-4" />
                创建后会直接进入项目详情页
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
              信息摘要
            </CardTitle>
            <CardDescription>提交前预览，确认信息无误。</CardDescription>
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
              AI 将为你
            </CardTitle>
            <CardDescription>创建项目后，AI 会根据你的描述自动执行以下流程：</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              <p>解析项目目标和类型，生成项目计划</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              <p>根据风格偏好和验收标准定制技术方案</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              <p>按照设定的自动化级别逐步执行任务</p>
            </div>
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
      <span className="flex items-center gap-1">
        {label}
        {helper && (
          <span className="text-xs font-normal text-muted-foreground opacity-70">ⓘ</span>
        )}
      </span>
      {children}
      {helper ? <span className="text-xs font-normal leading-relaxed text-muted-foreground">{helper}</span> : null}
    </label>
  )
}

function buildGoalDocument(
  goal: string,
  projectType: string,
  stylePreference: string,
  acceptanceCriteria: string,
  summary: string,
): string {
  const typeLabel = PROJECT_TYPES.find((t) => t.value === projectType)?.label ?? projectType
  return [
    `# Project goal`,
    goal.trim(),
    '',
    `## Project type`,
    typeLabel,
    '',
    `## Style preferences`,
    stylePreference.trim() || 'Not provided.',
    '',
    `## Acceptance criteria`,
    acceptanceCriteria.trim() || 'Not provided.',
    '',
    `## Intake summary`,
    summary,
  ].join('\n')
}

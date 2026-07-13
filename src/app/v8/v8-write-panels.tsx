'use client'

import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, CheckCircle2, Loader2, Plus, RefreshCw, Trash2, Upload } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { AgentSkillRow } from '@/db/schema'

type ProjectSummary = {
  id: string
  name: string
  status: string
  version: number
}

type RouteSummary = {
  id: string
  pathLabel: string
  routingMode: string
  status: string
}

type SettlementSummary = {
  id: string
  partnerName: string
  status: string
  meshRouteId: string | null
}

type BudgetSummary = {
  id: string
  projectId: string
  name: string
  period: string
}

type SimpleNotice = {
  error?: string | null
  success?: string | null
}

async function postJson<TBody extends object, TResponse = { error?: string; issues?: unknown }>(
  url: string,
  body: TBody,
  method = 'POST',
  headers?: Record<string, string>,
): Promise<TResponse> {
  const response = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(headers ?? {}),
    },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => ({}))) as { error?: string; issues?: unknown }
  if (!response.ok) {
    throw new Error(payload.error ?? response.statusText)
  }
  return payload as TResponse
}

function useSelectedId<T extends { id: string }>(items: T[]) {
  const [selectedId, setSelectedId] = useState('')
  useEffect(() => {
    if (!selectedId && items.length > 0) {
      setSelectedId(items[0].id)
    }
  }, [items, selectedId])
  return [selectedId, setSelectedId] as const
}

export function ProjectLaunchPanel({ projects }: { projects: ProjectSummary[] }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [primaryConversationId, setPrimaryConversationId] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<SimpleNotice>({})

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setNotice({})
    try {
      const body = await postJson<
        {
          name: string | undefined
          goal: string | undefined
          primaryConversationId: string | null
          createdBy: string
        },
        { project?: { id: string } }
      >('/api/projects/golden-path', {
        name: name.trim() || undefined,
        goal: goal.trim() || undefined,
        primaryConversationId: primaryConversationId.trim() || null,
        createdBy: 'v8-control-plane',
      })
      const projectId = body.project?.id
      if (!projectId) throw new Error('未返回 project id。')
      setNotice({ success: `Created project ${projectId}` })
      router.push(`/projects/${projectId}`)
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Plus className="size-4 text-sky-200" />
          Start a controlled run
        </CardTitle>
        <CardDescription className="text-slate-300">
          这里直接把新的项目运行体落到 `/api/projects/golden-path`，不是只留一个概念卡片。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form className="space-y-3" onSubmit={(event) => void createProject(event)}>
          <Field label="Project name" helper="用来创建新的受控运行项目。">
            <Input value={name} onChange={(event) => setName(event.currentTarget.value)} placeholder="例如：V8 self-improvement run" />
          </Field>
          <Field label="Goal" helper="描述这次运行要完成的目标。">
            <Textarea value={goal} onChange={(event) => setGoal(event.currentTarget.value)} className="min-h-24" placeholder="例如：验证审批、回滚和重放路径。"/>
          </Field>
          <Field label="Primary conversation id" helper="可选，绑定到已有对话。">
            <Input value={primaryConversationId} onChange={(event) => setPrimaryConversationId(event.currentTarget.value)} placeholder="conversation id" />
          </Field>
          <Button type="submit" disabled={busy} className="min-w-36">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
            Launch project
          </Button>
        </form>
        <Notice notice={notice} />
        <div className="grid gap-2 text-sm text-slate-300">
          <div>已有项目：{projects.length}</div>
        </div>
      </CardContent>
    </Card>
  )
}

export function ProjectWorkspaceOpsPanel({ projects }: { projects: ProjectSummary[] }) {
  const router = useRouter()
  const [selectedProjectId, setSelectedProjectId] = useSelectedId(projects)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [approvalRequest, setApprovalRequest] = useState('{\n  "action": "review"\n}')
  const [riskLevel, setRiskLevel] = useState<'low' | 'medium' | 'high'>('medium')
  const [transitionStatus, setTransitionStatus] = useState<ProjectSummary['status']>('DISCOVERY')
  const [transitionReason, setTransitionReason] = useState('')
  const [recoveryLabel, setRecoveryLabel] = useState('checkpoint')
  const [recoverySummary, setRecoverySummary] = useState('operator-initiated checkpoint')
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<SimpleNotice>({})

  const currentProject = useMemo(
    () => projects.find((item) => item.id === selectedProjectId) ?? projects[0] ?? null,
    [projects, selectedProjectId],
  )

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentProject) return
    setBusy('task')
    setNotice({})
    try {
      await postJson(`/api/projects/${encodeURIComponent(currentProject.id)}/tasks`, {
        title: taskTitle.trim(),
        description: taskDescription.trim() || null,
        kind: 'implementation',
      })
      setTaskTitle('')
      setTaskDescription('')
      setNotice({ success: `Task created for ${currentProject.name}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function createApproval(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentProject) return
    setBusy('approval')
    setNotice({})
    try {
      await postJson(`/api/projects/${encodeURIComponent(currentProject.id)}/approvals`, {
        taskId: null,
        riskLevel,
        request: JSON.parse(approvalRequest),
      })
      setNotice({ success: `Approval created for ${currentProject.name}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function runRecovery(action: 'checkpoint' | 'release-expired-leases' | 'requeue-failed-tasks') {
    if (!currentProject) return
    setBusy(action)
    setNotice({})
    try {
      const body =
        action === 'checkpoint'
          ? { action, label: recoveryLabel.trim() || 'checkpoint', summary: recoverySummary.trim() || null, createdBy: 'v8-control-plane' }
          : { action, actorId: 'v8-control-plane', reason: recoverySummary.trim() || null }
      await postJson(`/api/projects/${encodeURIComponent(currentProject.id)}/recovery`, body as Record<string, unknown>)
      setNotice({ success: `${action} submitted for ${currentProject.name}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function transitionProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentProject) return
    setBusy('transition')
    setNotice({})
    try {
      await postJson(`/api/projects/${encodeURIComponent(currentProject.id)}/transitions`, {
        expectedVersion: currentProject.version,
        status: transitionStatus,
        reason: transitionReason.trim() || null,
      })
      setNotice({ success: `Project ${currentProject.name} transitioned to ${transitionStatus}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="size-4 text-sky-200" />
          Workspace actions
        </CardTitle>
        <CardDescription className="text-slate-300">
          这里可以直接对项目下发任务、审批、恢复和状态切换。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field label="Project" helper="选择要操作的项目。">
          <select
            value={selectedProjectId}
            onChange={(event) => setSelectedProjectId(event.currentTarget.value)}
            className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name} · {project.status}
              </option>
            ))}
          </select>
        </Field>

        {currentProject ? (
          <div className="grid gap-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
            <div className="font-medium text-white">{currentProject.name}</div>
            <div>Version v{currentProject.version}</div>
          </div>
        ) : null}

        <div className="grid gap-4 xl:grid-cols-2">
          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void createTask(event)}>
            <div className="text-sm font-semibold text-white">Create task</div>
            <Field label="Task title" helper="创建一条真实项目任务。">
              <Input value={taskTitle} onChange={(event) => setTaskTitle(event.currentTarget.value)} />
            </Field>
            <Field label="Task description" helper="说明任务内容。">
              <Textarea value={taskDescription} onChange={(event) => setTaskDescription(event.currentTarget.value)} className="min-h-20" />
            </Field>
            <Button type="submit" disabled={busy === 'task' || !currentProject}>
              {busy === 'task' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Create task
            </Button>
          </form>

          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void createApproval(event)}>
            <div className="text-sm font-semibold text-white">Create approval</div>
            <Field label="Risk level" helper="审批风险分级。">
              <select
                value={riskLevel}
                onChange={(event) => setRiskLevel(event.currentTarget.value as 'low' | 'medium' | 'high')}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
              </select>
            </Field>
            <Field label="Request payload" helper="必须是合法 JSON。">
              <Textarea value={approvalRequest} onChange={(event) => setApprovalRequest(event.currentTarget.value)} className="min-h-28 font-mono text-xs" />
            </Field>
            <Button type="submit" disabled={busy === 'approval' || !currentProject}>
              {busy === 'approval' ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Create approval
            </Button>
          </form>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <div className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
            <div className="text-sm font-semibold text-white">Recovery</div>
            <Field label="Checkpoint label" helper="创建恢复检查点时的标签。">
              <Input value={recoveryLabel} onChange={(event) => setRecoveryLabel(event.currentTarget.value)} />
            </Field>
            <Field label="Summary" helper="恢复动作的说明。">
              <Input value={recoverySummary} onChange={(event) => setRecoverySummary(event.currentTarget.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void runRecovery('checkpoint')} disabled={busy !== null || !currentProject}>
                {busy === 'checkpoint' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Checkpoint
              </Button>
              <Button type="button" variant="outline" onClick={() => void runRecovery('release-expired-leases')} disabled={busy !== null || !currentProject}>
                Release leases
              </Button>
              <Button type="button" variant="outline" onClick={() => void runRecovery('requeue-failed-tasks')} disabled={busy !== null || !currentProject}>
                Requeue failed
              </Button>
            </div>
          </div>

          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void transitionProject(event)}>
            <div className="text-sm font-semibold text-white">Transition</div>
            <Field label="Target status" helper="切换项目状态。">
              <select
                value={transitionStatus}
                onChange={(event) => setTransitionStatus(event.currentTarget.value as ProjectSummary['status'])}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="DISCOVERY">DISCOVERY</option>
                <option value="PLANNING">PLANNING</option>
                <option value="EXECUTING">EXECUTING</option>
                <option value="VERIFYING">VERIFYING</option>
                <option value="AWAITING_APPROVAL">AWAITING_APPROVAL</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="PAUSED">PAUSED</option>
                <option value="FAILED">FAILED</option>
              </select>
            </Field>
            <Field label="Reason" helper="状态切换原因。">
              <Input value={transitionReason} onChange={(event) => setTransitionReason(event.currentTarget.value)} />
            </Field>
            <Button type="submit" disabled={busy === 'transition' || !currentProject}>
              {busy === 'transition' ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              Transition project
            </Button>
          </form>
        </div>

        <Notice notice={notice} />
      </CardContent>
    </Card>
  )
}

export function SkillRegistryOpsPanel({ skills }: { skills: AgentSkillRow[] }) {
  const router = useRouter()
  const [selectedSkillId, setSelectedSkillId] = useSelectedId(skills)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [content, setContent] = useState('# skill\n')
  const [keywords, setKeywords] = useState('')
  const [tags, setTags] = useState('')
  const [agentId, setAgentId] = useState('')
  const [importJson, setImportJson] = useState('{\n  "skills": [],\n  "overwrite": true\n}')
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<SimpleNotice>({})

  const currentSkill = useMemo(
    () => skills.find((skill) => skill.id === selectedSkillId) ?? skills[0] ?? null,
    [skills, selectedSkillId],
  )

  useEffect(() => {
    if (currentSkill) {
      setName(currentSkill.name)
      setDescription(currentSkill.description)
      setContent(currentSkill.content)
      setKeywords(currentSkill.triggerKeywords.join(', '))
      setTags(currentSkill.tags.join(', '))
      setAgentId(currentSkill.agentId ?? '')
    }
  }, [currentSkill])

  async function saveSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('save')
    setNotice({})
    try {
      await postJson('/api/agent-skills', {
        id: selectedSkillId || undefined,
        name: name.trim(),
        description: description.trim(),
        content,
        triggerKeywords: splitList(keywords),
        tags: splitList(tags),
        agentId: agentId.trim() || null,
      })
      setNotice({ success: selectedSkillId ? `Skill ${selectedSkillId} updated` : 'Skill created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function deleteSkill() {
    if (!selectedSkillId) return
    setBusy('delete')
    setNotice({})
    try {
      await postJson(`/api/agent-skills?id=${encodeURIComponent(selectedSkillId)}`, {}, 'DELETE')
      setSelectedSkillId('')
      setNotice({ success: `Skill ${selectedSkillId} deleted` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function importBundle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('import')
    setNotice({})
    try {
      await postJson('/api/agent-skills/import', JSON.parse(importJson))
      setNotice({ success: 'Skill bundle imported' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="size-4 text-sky-200" />
          Skill registry actions
        </CardTitle>
        <CardDescription className="text-slate-300">
          这里可以直接创建、更新、导入和删除技能记录。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-2">
          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void saveSkill(event)}>
            <div className="text-sm font-semibold text-white">Save skill</div>
            <Field label="Skill id" helper="留空则创建新技能，填写则更新现有记录。">
              <select
                value={selectedSkillId}
                onChange={(event) => setSelectedSkillId(event.currentTarget.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="">New skill</option>
                {skills.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Name">
              <Input value={name} onChange={(event) => setName(event.currentTarget.value)} />
            </Field>
            <Field label="Description">
              <Input value={description} onChange={(event) => setDescription(event.currentTarget.value)} />
            </Field>
            <Field label="Content">
              <Textarea value={content} onChange={(event) => setContent(event.currentTarget.value)} className="min-h-28 font-mono text-xs" />
            </Field>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Keywords">
                <Input value={keywords} onChange={(event) => setKeywords(event.currentTarget.value)} placeholder="comma, separated" />
              </Field>
              <Field label="Tags">
                <Input value={tags} onChange={(event) => setTags(event.currentTarget.value)} placeholder="comma, separated" />
              </Field>
            </div>
            <Field label="Agent id" helper="可选，绑定到特定 agent。">
              <Input value={agentId} onChange={(event) => setAgentId(event.currentTarget.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy === 'save'}>
                {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                Save skill
              </Button>
              <Button type="button" variant="outline" onClick={() => void deleteSkill()} disabled={busy === 'delete' || !selectedSkillId}>
                {busy === 'delete' ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                Delete
              </Button>
            </div>
          </form>

          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void importBundle(event)}>
            <div className="text-sm font-semibold text-white">Import bundle</div>
            <Field label="Bundle JSON" helper="直接导入技能 JSON。">
              <Textarea value={importJson} onChange={(event) => setImportJson(event.currentTarget.value)} className="min-h-56 font-mono text-xs" />
            </Field>
            <Button type="submit" disabled={busy === 'import'}>
              {busy === 'import' ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              Import bundle
            </Button>
          </form>
        </div>

        <Notice notice={notice} />
      </CardContent>
    </Card>
  )
}

export function DigitalTwinOpsPanel({
  routes,
  settlements,
  budgets,
}: {
  routes: RouteSummary[]
  settlements: SettlementSummary[]
  budgets: BudgetSummary[]
}) {
  const router = useRouter()
  const [selectedRouteId, setSelectedRouteId] = useSelectedId(routes)
  const [routeDecision, setRouteDecision] = useState('manual override')
  const [routingMode, setRoutingMode] = useState('manual')
  const [routeStatus, setRouteStatus] = useState('paused')
  const [routeSourceDomainId, setRouteSourceDomainId] = useState('')
  const [routeTargetDomainId, setRouteTargetDomainId] = useState('')
  const [routeFailoverStrategy, setRouteFailoverStrategy] = useState('retry')
  const [routeDelegationChain, setRouteDelegationChain] = useState('[]')
  const [routeEndpointId, setRouteEndpointId] = useState('')
  const [partnerName, setPartnerName] = useState('')
  const [usageUnits, setUsageUnits] = useState('1')
  const [amountMicros, setAmountMicros] = useState('1000000')
  const [currency, setCurrency] = useState('USD')
  const [budgetProjectId, setBudgetProjectId] = useState('')
  const [budgetName, setBudgetName] = useState('')
  const [budgetLimitMicros, setBudgetLimitMicros] = useState('10000000')
  const [budgetPeriod, setBudgetPeriod] = useState('monthly')
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<SimpleNotice>({})

  const currentRoute = useMemo(
    () => routes.find((route) => route.id === selectedRouteId) ?? routes[0] ?? null,
    [routes, selectedRouteId],
  )

  useEffect(() => {
    if (!budgetProjectId && budgets.length > 0) {
      setBudgetProjectId(budgets[0].projectId)
    }
  }, [budgetProjectId, budgets])

  async function saveRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('route')
    setNotice({})
    try {
      const body = currentRoute
        ? {
            id: currentRoute.id,
            routingMode,
            status: routeStatus,
            lastDecision: routeDecision,
          }
        : {
            sourceDomainId: routeSourceDomainId.trim(),
            targetDomainId: routeTargetDomainId.trim(),
            delegationChain: JSON.parse(routeDelegationChain),
            routingMode,
            failoverStrategy: routeFailoverStrategy,
            status: routeStatus,
            lastDecision: routeDecision,
            protocolHubConnectionId: routeEndpointId.trim() || null,
          }
      await postJson('/api/v7/federated-mesh', body)
      setNotice({ success: currentRoute ? `Route ${currentRoute.id} updated` : 'Route created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function saveSettlement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('settlement')
    setNotice({})
    try {
      await postJson('/api/v7/settlement', {
        partnerName: partnerName.trim() || 'partner',
        meshRouteId: selectedRouteId || null,
        usageWindowStartAt: Date.now() - 60_000,
        usageWindowEndAt: Date.now(),
        usageUnits: Number(usageUnits) || 0,
        currency: currency.trim() || 'USD',
        amountMicros: Number(amountMicros) || 0,
        status: 'draft',
      })
      setNotice({ success: 'Settlement created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('budget')
    setNotice({})
    try {
      await postJson('/api/billing/budgets', {
        projectId: budgetProjectId.trim(),
        name: budgetName.trim() || 'V8 budget',
        limitMicros: Number(budgetLimitMicros) || 0,
        period: budgetPeriod,
        alertThreshold: 80,
        enabled: true,
      })
      setNotice({ success: 'Budget created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="size-4 text-sky-200" />
          Twin control actions
        </CardTitle>
        <CardDescription className="text-slate-300">
          这里可以创建和更新路由、结算和预算记录，并把自动路由切回手动模式。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-2">
          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void saveRoute(event)}>
            <div className="text-sm font-semibold text-white">Route control</div>
            <Field label="Existing route" helper="选择已有路由后可直接改成 manual。">
              <select
                value={selectedRouteId}
                onChange={(event) => setSelectedRouteId(event.currentTarget.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="">New route</option>
                {routes.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.pathLabel} · {route.routingMode}
                  </option>
                ))}
              </select>
            </Field>
            {!currentRoute ? (
              <>
                <Field label="Source domain id">
                  <Input value={routeSourceDomainId} onChange={(event) => setRouteSourceDomainId(event.currentTarget.value)} />
                </Field>
                <Field label="Target domain id">
                  <Input value={routeTargetDomainId} onChange={(event) => setRouteTargetDomainId(event.currentTarget.value)} />
                </Field>
                <Field label="Protocol hub id">
                  <Input value={routeEndpointId} onChange={(event) => setRouteEndpointId(event.currentTarget.value)} placeholder="optional" />
                </Field>
                <Field label="Delegation chain">
                  <Textarea value={routeDelegationChain} onChange={(event) => setRouteDelegationChain(event.currentTarget.value)} className="min-h-20 font-mono text-xs" />
                </Field>
                <Field label="Failover strategy">
                  <Input value={routeFailoverStrategy} onChange={(event) => setRouteFailoverStrategy(event.currentTarget.value)} />
                </Field>
              </>
            ) : (
              <div className="rounded-[1rem] border border-white/10 bg-white/5 p-3 text-sm text-slate-300">
                {currentRoute.pathLabel}
              </div>
            )}
            <Field label="Routing mode">
              <select
                value={routingMode}
                onChange={(event) => setRoutingMode(event.currentTarget.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="manual">manual</option>
                <option value="primary">primary</option>
                <option value="fallback">fallback</option>
              </select>
            </Field>
            <Field label="Route status">
              <select
                value={routeStatus}
                onChange={(event) => setRouteStatus(event.currentTarget.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="planned">planned</option>
                <option value="active">active</option>
                <option value="paused">paused</option>
                <option value="failed">failed</option>
              </select>
            </Field>
            <Field label="Decision note">
              <Input value={routeDecision} onChange={(event) => setRouteDecision(event.currentTarget.value)} />
            </Field>
            <Button type="submit" disabled={busy === 'route'}>
              {busy === 'route' ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Save route
            </Button>
          </form>

          <div className="grid gap-4">
            <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void saveSettlement(event)}>
              <div className="text-sm font-semibold text-white">Settlement</div>
              <Field label="Partner name">
                <Input value={partnerName} onChange={(event) => setPartnerName(event.currentTarget.value)} />
              </Field>
              <Field label="Usage units">
                <Input value={usageUnits} onChange={(event) => setUsageUnits(event.currentTarget.value)} />
              </Field>
              <Field label="Amount micros">
                <Input value={amountMicros} onChange={(event) => setAmountMicros(event.currentTarget.value)} />
              </Field>
              <Field label="Currency">
                <Input value={currency} onChange={(event) => setCurrency(event.currentTarget.value)} />
              </Field>
              <Button type="submit" disabled={busy === 'settlement'}>
                {busy === 'settlement' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Create settlement
              </Button>
            </form>

            <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void saveBudget(event)}>
              <div className="text-sm font-semibold text-white">Budget</div>
              <Field label="Project id">
                <Input value={budgetProjectId} onChange={(event) => setBudgetProjectId(event.currentTarget.value)} />
              </Field>
              <Field label="Budget name">
                <Input value={budgetName} onChange={(event) => setBudgetName(event.currentTarget.value)} />
              </Field>
              <Field label="Limit micros">
                <Input value={budgetLimitMicros} onChange={(event) => setBudgetLimitMicros(event.currentTarget.value)} />
              </Field>
              <Field label="Period">
                <select
                  value={budgetPeriod}
                  onChange={(event) => setBudgetPeriod(event.currentTarget.value)}
                  className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
                >
                  <option value="daily">daily</option>
                  <option value="weekly">weekly</option>
                  <option value="monthly">monthly</option>
                  <option value="quarterly">quarterly</option>
                </select>
              </Field>
              <Button type="submit" disabled={busy === 'budget'}>
                {busy === 'budget' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Create budget
              </Button>
            </form>
          </div>
        </div>

        <div className="grid gap-3 xl:grid-cols-2">
          <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
            <div className="text-sm font-semibold text-white">Routes</div>
            <div className="mt-3 grid gap-2 text-sm text-slate-300">
              {routes.slice(0, 4).map((route) => (
                <div key={route.id} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  {route.pathLabel} · {route.routingMode}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
            <div className="text-sm font-semibold text-white">Settlements</div>
            <div className="mt-3 grid gap-2 text-sm text-slate-300">
              {settlements.slice(0, 4).map((settlement) => (
                <div key={settlement.id} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  {settlement.partnerName} · {settlement.status}
                </div>
              ))}
            </div>
          </div>
        </div>

        <Notice notice={notice} />
      </CardContent>
    </Card>
  )
}

export function PackOpsPanel() {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<SimpleNotice>({})
  const [trustName, setTrustName] = useState('V8 trust domain')
  const [issuer, setIssuer] = useState('agenthub.local')
  const [audience, setAudience] = useState('v8-partners')
  const [subject, setSubject] = useState('urn:agenthub:v8')
  const [policy, setPolicy] = useState('export blocked unless explicitly approved')
  const [peerName, setPeerName] = useState('Partner API')
  const [endpointUrl, setEndpointUrl] = useState('https://example.com/api')
  const [requestedVersion, setRequestedVersion] = useState('v1')
  const [routingSourceDomainId, setRoutingSourceDomainId] = useState('')
  const [routingTargetDomainId, setRoutingTargetDomainId] = useState('')

  async function createTrustDomain(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('trust')
    setNotice({})
    try {
      await postJson('/api/v7/trust-domains', {
        name: trustName.trim(),
        issuer: issuer.trim(),
        audience: audience.trim(),
        identitySubject: subject.trim(),
        trustPolicy: policy.trim(),
        status: 'active',
      })
      setNotice({ success: 'Trust domain created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function createProtocolHub(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('protocol')
    setNotice({})
    try {
      await postJson('/api/v7/protocol-hub', {
        protocolType: 'partner-api',
        peerName: peerName.trim(),
        endpointUrl: endpointUrl.trim(),
        requestedVersion: requestedVersion.trim(),
      })
      setNotice({ success: 'Protocol hub connection created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function createMeshRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('mesh')
    setNotice({})
    try {
      await postJson('/api/v7/federated-mesh', {
        sourceDomainId: routingSourceDomainId.trim(),
        targetDomainId: routingTargetDomainId.trim(),
        delegationChain: [],
        routingMode: 'primary',
        failoverStrategy: 'retry',
        status: 'active',
        lastDecision: 'created from V8 pack surface',
      })
      setNotice({ success: 'Federated mesh route created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle2 className="size-4 text-sky-200" />
          Pack operations
        </CardTitle>
        <CardDescription className="text-slate-300">
          这里直接生成 trust / protocol / mesh 记录，让 industry packs 变成可写的控制面。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-3">
          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void createTrustDomain(event)}>
            <div className="text-sm font-semibold text-white">Trust domain</div>
            <Field label="Name"><Input value={trustName} onChange={(event) => setTrustName(event.currentTarget.value)} /></Field>
            <Field label="Issuer"><Input value={issuer} onChange={(event) => setIssuer(event.currentTarget.value)} /></Field>
            <Field label="Audience"><Input value={audience} onChange={(event) => setAudience(event.currentTarget.value)} /></Field>
            <Field label="Subject"><Input value={subject} onChange={(event) => setSubject(event.currentTarget.value)} /></Field>
            <Field label="Policy"><Textarea value={policy} onChange={(event) => setPolicy(event.currentTarget.value)} className="min-h-24" /></Field>
            <Button type="submit" disabled={busy === 'trust'}>
              {busy === 'trust' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Create trust domain
            </Button>
          </form>

          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void createProtocolHub(event)}>
            <div className="text-sm font-semibold text-white">Protocol hub</div>
            <Field label="Peer name"><Input value={peerName} onChange={(event) => setPeerName(event.currentTarget.value)} /></Field>
            <Field label="Endpoint URL"><Input value={endpointUrl} onChange={(event) => setEndpointUrl(event.currentTarget.value)} /></Field>
            <Field label="Requested version"><Input value={requestedVersion} onChange={(event) => setRequestedVersion(event.currentTarget.value)} /></Field>
            <Button type="submit" disabled={busy === 'protocol'}>
              {busy === 'protocol' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Create connection
            </Button>
          </form>

          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void createMeshRoute(event)}>
            <div className="text-sm font-semibold text-white">Mesh route</div>
            <Field label="Source domain id"><Input value={routingSourceDomainId} onChange={(event) => setRoutingSourceDomainId(event.currentTarget.value)} /></Field>
            <Field label="Target domain id"><Input value={routingTargetDomainId} onChange={(event) => setRoutingTargetDomainId(event.currentTarget.value)} /></Field>
            <div className="text-xs text-slate-300">创建后可直接在 `/v8/digital-twin` 里切到 manual，完成 auto routing disable 验证。</div>
            <Button type="submit" disabled={busy === 'mesh'}>
              {busy === 'mesh' ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              Create route
            </Button>
          </form>
        </div>

        <Notice notice={notice} />
      </CardContent>
    </Card>
  )
}

export function CommercializationOpsPanel({
  settlements,
  budgets,
  organizationId,
  projectId,
  role,
  commercializationApiBase,
  writesEnabled = true,
}: {
  settlements: SettlementSummary[]
  budgets: BudgetSummary[]
  organizationId?: string
  projectId?: string
  role?: 'viewer' | 'member' | 'admin' | 'owner'
  commercializationApiBase?: string
  writesEnabled?: boolean
}) {
  const router = useRouter()
  const [selectedSettlementId, setSelectedSettlementId] = useSelectedId(settlements)
  const [partnerName, setPartnerName] = useState('partner')
  const [status, setStatus] = useState('draft')
  const [usageUnits, setUsageUnits] = useState('1')
  const [amountMicros, setAmountMicros] = useState('1000000')
  const [currency, setCurrency] = useState('USD')
  const [budgetProjectId, setBudgetProjectId] = useState(projectId?.trim() || '')
  const [budgetName, setBudgetName] = useState('V8 commercial budget')
  const [budgetLimitMicros, setBudgetLimitMicros] = useState('10000000')
  const [budgetPeriod, setBudgetPeriod] = useState('monthly')
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<SimpleNotice>({})

  const currentSettlement = useMemo(
    () => settlements.find((item) => item.id === selectedSettlementId) ?? settlements[0] ?? null,
    [settlements, selectedSettlementId],
  )

  useEffect(() => {
    if (!budgetProjectId && budgets.length > 0) {
      setBudgetProjectId(budgets[0].projectId)
    }
  }, [budgetProjectId, budgets])

  const requestHeaders = commercializationApiBase
    ? {
        'x-org-id': organizationId?.trim() || 'local-user',
        'x-project-id': projectId?.trim() || '',
        'x-org-role': role ?? 'member',
      }
    : undefined

  async function saveSettlement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (commercializationApiBase && !writesEnabled) {
      setNotice({ error: 'Commercialization writes are disabled.' })
      return
    }
    setBusy('settlement')
    setNotice({})
    try {
      await postJson(
        commercializationApiBase ? `${commercializationApiBase}/settlements` : '/api/v7/settlement',
        commercializationApiBase
          ? {
              organizationId: organizationId?.trim() || undefined,
              projectId: projectId?.trim() || undefined,
              role,
              partnerName: partnerName.trim(),
              usageWindowStartAt: Date.now() - 60_000,
              usageWindowEndAt: Date.now(),
              usageUnits: Number(usageUnits) || 0,
              currency: currency.trim() || 'USD',
              amountMicros: Number(amountMicros) || 0,
              status,
            }
          : {
              partnerName: partnerName.trim(),
              usageWindowStartAt: Date.now() - 60_000,
              usageWindowEndAt: Date.now(),
              usageUnits: Number(usageUnits) || 0,
              currency: currency.trim() || 'USD',
              amountMicros: Number(amountMicros) || 0,
              status,
            },
        'POST',
        requestHeaders,
      )
      setNotice({ success: 'Settlement created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function patchSettlement() {
    if (!currentSettlement) return
    if (commercializationApiBase && !writesEnabled) {
      setNotice({ error: 'Commercialization writes are disabled.' })
      return
    }
    setBusy('patch')
    setNotice({})
    try {
      await postJson(
        commercializationApiBase
          ? `${commercializationApiBase}/settlements/${encodeURIComponent(currentSettlement.id)}`
          : '/api/v7/settlement',
        commercializationApiBase
          ? {
              organizationId: organizationId?.trim() || undefined,
              projectId: projectId?.trim() || undefined,
              role,
              id: currentSettlement.id,
              status: 'settled',
              settledAt: Date.now(),
            }
          : {
              id: currentSettlement.id,
              status: 'settled',
              settledAt: Date.now(),
            },
        'PATCH',
        requestHeaders,
      )
      setNotice({ success: `Settlement ${currentSettlement.id} updated` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function deleteSettlement() {
    if (!currentSettlement || commercializationApiBase) return
    setBusy('delete')
    setNotice({})
    try {
      await postJson(`/api/v7/settlement?id=${encodeURIComponent(currentSettlement.id)}`, {}, 'DELETE')
      setSelectedSettlementId('')
      setNotice({ success: `Settlement ${currentSettlement.id} deleted` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (commercializationApiBase && !writesEnabled) {
      setNotice({ error: 'Commercialization writes are disabled.' })
      return
    }
    setBusy('budget')
    setNotice({})
    try {
      await postJson(
        commercializationApiBase ? `${commercializationApiBase}/budgets` : '/api/billing/budgets',
        commercializationApiBase
          ? {
              organizationId: organizationId?.trim() || undefined,
              projectId: budgetProjectId.trim(),
              role,
              name: budgetName.trim(),
              limitMicros: Number(budgetLimitMicros) || 0,
              period: budgetPeriod,
              alertThreshold: 75,
              enabled: true,
            }
          : {
              projectId: budgetProjectId.trim(),
              name: budgetName.trim(),
              limitMicros: Number(budgetLimitMicros) || 0,
              period: budgetPeriod,
              alertThreshold: 75,
              enabled: true,
            },
        'POST',
        requestHeaders,
      )
      setNotice({ success: 'Budget created' })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function patchBudget() {
    const currentBudget = budgets.find((item) => item.projectId === budgetProjectId) ?? budgets[0] ?? null
    if (!currentBudget || commercializationApiBase) return
    setBusy('budget-patch')
    setNotice({})
    try {
      await postJson(
        '/api/billing/budgets',
        {
          id: currentBudget.id,
          projectId: budgetProjectId.trim(),
          name: budgetName.trim(),
          limitMicros: Number(budgetLimitMicros) || 0,
          period: budgetPeriod,
          alertThreshold: 75,
          enabled: true,
        },
        'PATCH',
      )
      setNotice({ success: `Budget ${currentBudget.id} updated` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowRight className="size-4 text-sky-200" />
          Commercial operations
        </CardTitle>
        <CardDescription className="text-slate-300">
          这里能直接维护结算记录和预算，作为 commercial surface 的真实写入口。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-2">
          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void saveSettlement(event)}>
            <div className="text-sm font-semibold text-white">Settlement</div>
            <Field label="Partner name"><Input value={partnerName} onChange={(event) => setPartnerName(event.currentTarget.value)} /></Field>
            <Field label="Status">
              <select
                value={status}
                onChange={(event) => setStatus(event.currentTarget.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="draft">draft</option>
                <option value="issued">issued</option>
                <option value="pending">pending</option>
                <option value="settled">settled</option>
                <option value="disputed">disputed</option>
              </select>
            </Field>
            <Field label="Usage units"><Input value={usageUnits} onChange={(event) => setUsageUnits(event.currentTarget.value)} /></Field>
            <Field label="Amount micros"><Input value={amountMicros} onChange={(event) => setAmountMicros(event.currentTarget.value)} /></Field>
            <Field label="Currency"><Input value={currency} onChange={(event) => setCurrency(event.currentTarget.value)} /></Field>
            <Button type="submit" disabled={busy === 'settlement' || (commercializationApiBase ? !writesEnabled : false)}>
              {busy === 'settlement' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Create settlement
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void patchSettlement()} disabled={busy === 'patch' || !currentSettlement || (commercializationApiBase ? !writesEnabled : false)}>
                Update selected
              </Button>
              {commercializationApiBase ? null : (
                <Button type="button" variant="outline" onClick={() => void deleteSettlement()} disabled={busy === 'delete' || !currentSettlement}>
                  {busy === 'delete' ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                  Delete selected
                </Button>
              )}
            </div>
            <Field label="Selected settlement" helper="选择一条现有记录再做 patch/delete。">
              <select
                value={selectedSettlementId}
                onChange={(event) => setSelectedSettlementId(event.currentTarget.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="">None</option>
                {settlements.map((settlement) => (
                  <option key={settlement.id} value={settlement.id}>
                    {settlement.partnerName} · {settlement.status}
                  </option>
                ))}
              </select>
            </Field>
          </form>

          <form className="space-y-3 rounded-[1.25rem] border border-white/10 bg-black/20 p-4" onSubmit={(event) => void saveBudget(event)}>
            <div className="text-sm font-semibold text-white">Budget</div>
            <Field label="Project id"><Input value={budgetProjectId} onChange={(event) => setBudgetProjectId(event.currentTarget.value)} /></Field>
            <Field label="Budget name"><Input value={budgetName} onChange={(event) => setBudgetName(event.currentTarget.value)} /></Field>
            <Field label="Limit micros"><Input value={budgetLimitMicros} onChange={(event) => setBudgetLimitMicros(event.currentTarget.value)} /></Field>
            <Field label="Period">
              <select
                value={budgetPeriod}
                onChange={(event) => setBudgetPeriod(event.currentTarget.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm outline-none transition focus:border-sky-300/40"
              >
                <option value="daily">daily</option>
                <option value="weekly">weekly</option>
                <option value="monthly">monthly</option>
                <option value="quarterly">quarterly</option>
              </select>
            </Field>
            <Button type="submit" disabled={busy === 'budget' || (commercializationApiBase ? !writesEnabled : false)}>
              {busy === 'budget' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Create budget
            </Button>
            {commercializationApiBase ? null : (
              <Button type="button" variant="outline" onClick={() => void patchBudget()} disabled={busy === 'budget-patch' || !budgets.length}>
                Update selected budget
              </Button>
            )}
          </form>
        </div>

        <div className="grid gap-3 xl:grid-cols-2">
          <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
            <div className="text-sm font-semibold text-white">Settlements</div>
            <div className="mt-3 grid gap-2 text-sm text-slate-300">
              {settlements.slice(0, 4).map((settlement) => (
                <div key={settlement.id} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  {settlement.partnerName} · {settlement.status}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
            <div className="text-sm font-semibold text-white">Budgets</div>
            <div className="mt-3 grid gap-2 text-sm text-slate-300">
              {budgets.slice(0, 4).map((budget) => (
                <div key={budget.id} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  {budget.name} · {budget.period}
                </div>
              ))}
            </div>
          </div>
        </div>

        {!commercializationApiBase && !writesEnabled ? (
          <p className="text-sm text-amber-200">Commercialization writes are disabled.</p>
        ) : null}

        <Notice notice={notice} />
      </CardContent>
    </Card>
  )
}

function Field({
  label,
  helper,
  children,
}: {
  label: string
  helper?: string
  children: ReactNode
}) {
  return (
    <label className="grid gap-1 text-sm font-medium text-slate-100">
      <span>{label}</span>
      {children}
      {helper ? <span className="text-xs font-normal text-slate-400">{helper}</span> : null}
    </label>
  )
}

function Notice({ notice }: { notice: SimpleNotice }) {
  if (!notice.error && !notice.success) return null
  return (
    <div
      className={
        notice.error
          ? 'rounded-2xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-sm text-rose-100'
          : 'rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-100'
      }
    >
      {notice.error ?? notice.success}
    </div>
  )
}

function splitList(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

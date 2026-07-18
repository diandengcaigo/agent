'use client'

import {
  Bell,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  DollarSign,
  Download,
  FolderKanban,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UserRoundCog,
  Wrench,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react'

import InstancePanel from '@/components/instance-panel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type {
  AgentSkillRow,
  CronJobRow,
  NotificationChannelRow,
  ProfileRow,
  ProjectApprovalRow,
  ProjectEventRow,
  ProjectMemoryRow,
  ProjectRow,
  ProjectTaskRow,
  ReviewCycleRow,
  WebhookSubscriptionRow,
} from '@/db/schema'
import { isEnabled } from '@/config/features'
import type { CapabilityImportGovernance } from '@/server/capability-import-governance'

type CronJobsResponse = { jobs: CronJobRow[] } | { error: string }
type ReviewCyclesResponse = { cycles: ReviewCycleRow[] } | { error: string }
type WebhookSubscriptionsResponse = { subscriptions: WebhookSubscriptionRow[] } | { error: string }
type AgentSkillsResponse = { skills: AgentSkillRow[] } | { error: string }
type ProjectMemoriesResponse = { memories: ProjectMemoryRow[] } | { error: string }
type ProjectsResponse = { projects: ProjectRow[] } | { error: string }
type ProjectTasksResponse = { tasks: ProjectTaskRow[] } | { error: string }
type ProjectApprovalsResponse = { approvals: ProjectApprovalRow[] } | { error: string }
type ProjectEventsResponse = { events: ProjectEventRow[] } | { error: string }
type ProfileSummary = Pick<ProfileRow, 'id' | 'name' | 'isActive'>
type NotificationChannelSummary = Pick<NotificationChannelRow, 'id' | 'name' | 'type' | 'enabled'> & {
  hasSecret?: boolean
  hasTarget?: boolean
}

interface ManagementData {
  cronJobs: CronJobRow[]
  webhookSubscriptions: WebhookSubscriptionRow[]
  profiles: ProfileSummary[]
  notificationChannels: NotificationChannelSummary[]
  reviewCycles: ReviewCycleRow[]
  agentSkills: AgentSkillRow[]
  projectMemories: ProjectMemoryRow[]
  projects: ProjectRow[]
  projectTasks: ProjectTaskRow[]
  projectApprovals: ProjectApprovalRow[]
  projectEvents: ProjectEventRow[]
}

interface ManagementForms {
  cronName: string
  cronSchedule: string
  cronAgentId: string
  cronConversationId: string
  cronPrompt: string
  webhookName: string
  webhookPath: string
  webhookSecret: string
  webhookAgentId: string
  webhookConversationId: string
  webhookPrompt: string
  profileName: string
  profileDescription: string
  channelName: string
  channelType: NotificationChannelSummary['type']
  channelUrl: string
  channelSecret: string
  channelEmail: string
  channelTelegramToken: string
  channelTelegramChatId: string
  skillId: string
  skillName: string
  skillDescription: string
  skillContent: string
  skillAgentId: string
  skillKeywords: string
  skillTags: string
  memoryProjectId: string
  memorySearch: string
  memoryType: string
  reviewAgentId: string
  reviewConversationId: string
  reviewPrompt: string
  projectName: string
  projectGoal: string
  activeProjectId: string
  taskTitle: string
  taskDependsOn: string
  taskLeaseOwner: string
  approvalRiskLevel: 'low' | 'medium' | 'high'
  approvalRequest: string
}

type SkillImportEntry = {
  name: string
  description: string
  content: string
  triggerKeywords: string[]
  tags: string[]
  agentId: string | null
}

type SkillImportBundle = {
  skills: SkillImportEntry[]
  overwrite?: boolean
  sourceType?: 'registry' | 'external'
  sourceRef?: string
  sourceVersion?: string
}

type SkillImportDraft = {
  fileName: string
  bundle: SkillImportBundle
  governance: CapabilityImportGovernance
}

const EMPTY_FORMS: ManagementForms = {
  cronName: '',
  cronSchedule: '1 day',
  cronAgentId: '',
  cronConversationId: '',
  cronPrompt: '',
  webhookName: '',
  webhookPath: '',
  webhookSecret: '',
  webhookAgentId: '',
  webhookConversationId: '',
  webhookPrompt: '',
  profileName: '',
  profileDescription: '',
  channelName: '',
  channelType: 'webhook',
  channelUrl: '',
  channelSecret: '',
  channelEmail: '',
  channelTelegramToken: '',
  channelTelegramChatId: '',
  skillId: '',
  skillName: '',
  skillDescription: '',
  skillContent: '',
  skillAgentId: '',
  skillKeywords: '',
  skillTags: '',
  memoryProjectId: '',
  memorySearch: '',
  memoryType: '',
  reviewAgentId: '',
  reviewConversationId: '',
  reviewPrompt: '',
  projectName: '',
  projectGoal: '',
  activeProjectId: '',
  taskTitle: '',
  taskDependsOn: '',
  taskLeaseOwner: 'operator',
  approvalRiskLevel: 'medium',
  approvalRequest: '{"action":"review"}',
}

export default function ManagementPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading management surface...</div>}>
      <ManagementPageContent />
    </Suspense>
  )
}

function ManagementPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [data, setData] = useState<ManagementData>({
    cronJobs: [],
    webhookSubscriptions: [],
    profiles: [],
    notificationChannels: [],
    reviewCycles: [],
    agentSkills: [],
    projectMemories: [],
    projects: [],
    projectTasks: [],
    projectApprovals: [],
    projectEvents: [],
  })
  const [forms, setForms] = useState<ManagementForms>(EMPTY_FORMS)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [skillImportDraft, setSkillImportDraft] = useState<SkillImportDraft | null>(null)
  const [skillSearch, setSkillSearch] = useState('')
  const [skillTagFilter, setSkillTagFilter] = useState<string | null>(null)

  const activeProfiles = useMemo(() => data.profiles.filter((profile) => profile.isActive).length, [data.profiles])
  const enabledChannels = useMemo(
    () => data.notificationChannels.filter((channel) => channel.enabled).length,
    [data.notificationChannels],
  )
  const enabledCronJobs = useMemo(() => data.cronJobs.filter((job) => job.enabled).length, [data.cronJobs])
  const openReviewCycles = useMemo(
    () => data.reviewCycles.filter((cycle) => cycle.status !== 'completed' && cycle.status !== 'rejected').length,
    [data.reviewCycles],
  )
  const importOrganizationId = searchParams.get('orgId') ?? 'local-user'
  const importRole = normalizeRole(searchParams.get('role'))

  async function loadManagementData(override?: { projectId?: string; search?: string; type?: string; activeProjectId?: string }) {
    setError(null)
    const projectId = override?.projectId ?? forms.memoryProjectId
    const search = override?.search ?? forms.memorySearch
    const type = override?.type ?? forms.memoryType
    const memoryParams = new URLSearchParams()
    if (projectId.trim()) memoryParams.set('projectId', projectId.trim())
    if (search.trim()) memoryParams.set('q', search.trim())
    if (type.trim()) memoryParams.set('type', type.trim())
    const memoryUrl = memoryParams.size > 0 ? `/api/project-memories?${memoryParams}` : '/api/project-memories'
    const activeProjectId = (override?.activeProjectId ?? forms.activeProjectId).trim()

    const [
      cronJobs,
      webhookSubscriptions,
      profiles,
      notificationChannels,
      reviewCycles,
      agentSkills,
      projectMemories,
      projects,
      projectTasks,
      projectApprovals,
      projectEvents,
    ] = await Promise.all([
      fetchJson<CronJobsResponse>('/api/cron-jobs'),
      fetchJson<WebhookSubscriptionsResponse>('/api/webhook-subscriptions'),
      fetchJson<ProfileSummary[] | { error: string }>('/api/profiles'),
      fetchJson<NotificationChannelSummary[] | { error: string }>('/api/notification-channels'),
      fetchJson<ReviewCyclesResponse>('/api/review-cycles'),
      fetchJson<AgentSkillsResponse>('/api/agent-skills'),
      fetchJson<ProjectMemoriesResponse>(memoryUrl),
      fetchJson<ProjectsResponse>('/api/projects'),
      activeProjectId
        ? fetchJson<ProjectTasksResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/tasks`)
        : Promise.resolve({ tasks: [] }),
      activeProjectId
        ? fetchJson<ProjectApprovalsResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/approvals`)
        : Promise.resolve({ approvals: [] }),
      activeProjectId
        ? fetchJson<ProjectEventsResponse>(`/api/projects/${encodeURIComponent(activeProjectId)}/events`)
        : Promise.resolve({ events: [] }),
    ])

    setData({
      cronJobs: 'jobs' in cronJobs ? cronJobs.jobs : [],
      webhookSubscriptions: 'subscriptions' in webhookSubscriptions ? webhookSubscriptions.subscriptions : [],
      profiles: Array.isArray(profiles) ? profiles : [],
      notificationChannels: Array.isArray(notificationChannels) ? notificationChannels : [],
      reviewCycles: 'cycles' in reviewCycles ? reviewCycles.cycles : [],
      agentSkills: 'skills' in agentSkills ? agentSkills.skills : [],
      projectMemories: 'memories' in projectMemories ? projectMemories.memories : [],
      projects: 'projects' in projects ? projects.projects : [],
      projectTasks: 'tasks' in projectTasks ? projectTasks.tasks : [],
      projectApprovals: 'approvals' in projectApprovals ? projectApprovals.approvals : [],
      projectEvents: 'events' in projectEvents ? projectEvents.events : [],
    })

    const errors = [
      'error' in cronJobs ? `Cron jobs: ${cronJobs.error}` : null,
      'error' in webhookSubscriptions ? `Webhooks: ${webhookSubscriptions.error}` : null,
      !Array.isArray(profiles) && 'error' in profiles ? `Profiles: ${profiles.error}` : null,
      !Array.isArray(notificationChannels) && 'error' in notificationChannels
        ? `Notifications: ${notificationChannels.error}`
        : null,
      'error' in reviewCycles ? `Review cycles: ${reviewCycles.error}` : null,
      'error' in agentSkills ? `Skills: ${agentSkills.error}` : null,
      'error' in projectMemories ? `Project memory: ${projectMemories.error}` : null,
      'error' in projects ? `Projects: ${projects.error}` : null,
      'error' in projectTasks ? `Project tasks: ${projectTasks.error}` : null,
      'error' in projectApprovals ? `Project approvals: ${projectApprovals.error}` : null,
      'error' in projectEvents ? `Project events: ${projectEvents.error}` : null,
    ].filter(Boolean)

    if (errors.length > 0) setError(errors.join(' · '))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void loadManagementData()
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // Initial management snapshot only; filters reload through the search form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const oauthStatus = searchParams.get('mcp_oauth')
    if (!oauthStatus) return
    const message = searchParams.get('message')
    if (oauthStatus === 'success') {
      setNotice('External MCP browser OAuth connected successfully')
    } else if (oauthStatus === 'error') {
      setError(message ? `External MCP browser OAuth failed: ${message}` : 'External MCP browser OAuth failed')
    }
    router.replace('/management')
  }, [router, searchParams])

  function updateForm<K extends keyof ManagementForms>(key: K, value: ManagementForms[K]) {
    setForms((current) => ({ ...current, [key]: value }))
  }

  async function withBusy(key: string, action: () => Promise<void>) {
    setBusy(key)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function handleCreateCronJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('cron', async () => {
      await postJson('/api/cron-jobs', {
        name: forms.cronName.trim(),
        schedule: forms.cronSchedule.trim(),
        agentId: forms.cronAgentId.trim(),
        conversationId: forms.cronConversationId.trim(),
        prompt: forms.cronPrompt.trim(),
        skillIds: [],
        enabled: true,
      })
      setForms((current) => ({ ...current, cronName: '', cronPrompt: '' }))
      await loadManagementData()
    })
  }

  async function handleCreateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('profile', async () => {
      await postJson('/api/profiles', {
        name: forms.profileName.trim(),
        description: forms.profileDescription.trim(),
        config: {},
        isActive: false,
      })
      setForms((current) => ({ ...current, profileName: '', profileDescription: '' }))
      await loadManagementData()
    })
  }

  async function handleCreateWebhook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('webhook', async () => {
      await postJson('/api/webhook-subscriptions', {
        name: forms.webhookName.trim(),
        path: forms.webhookPath.trim().replace(/^\/+/, ''),
        secret: forms.webhookSecret.trim(),
        agentId: forms.webhookAgentId.trim(),
        conversationId: forms.webhookConversationId.trim(),
        prompt: forms.webhookPrompt.trim(),
        skillIds: [],
        enabled: true,
      })
      setForms((current) => ({ ...current, webhookName: '', webhookPath: '', webhookSecret: '', webhookPrompt: '' }))
      await loadManagementData()
    })
  }

  async function handleCreateNotificationChannel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('notification', async () => {
      const config = buildNotificationChannelConfig(forms)
      if (!config) {
        throw new Error(`Missing required config for ${forms.channelType} channel`)
      }
      await postJson('/api/notification-channels', {
        name: forms.channelName.trim(),
        type: forms.channelType,
        config,
        enabled: true,
      })
      setForms((current) => ({
        ...current,
        channelName: '',
        channelUrl: '',
        channelSecret: '',
        channelEmail: '',
        channelTelegramToken: '',
        channelTelegramChatId: '',
      }))
      await loadManagementData()
    })
  }

  async function handleSaveSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('skill', async () => {
      const body = {
        id: forms.skillId || undefined,
        name: forms.skillName.trim(),
        description: forms.skillDescription.trim(),
        content: forms.skillContent.trim(),
        agentId: forms.skillAgentId.trim() || null,
        triggerKeywords: splitList(forms.skillKeywords),
        tags: splitList(forms.skillTags),
      }
      const response = await fetch('/api/agent-skills', {
        method: forms.skillId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = (await response.json().catch(() => ({}))) as { skill?: AgentSkillRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      const saved = payload.skill
      setForms((current) => ({
        ...current,
        skillId: saved?.id ?? '',
        skillName: saved?.name ?? current.skillName,
        skillDescription: saved?.description ?? current.skillDescription,
        skillContent: saved?.content ?? current.skillContent,
        skillAgentId: saved?.agentId ?? '',
        skillKeywords: saved?.triggerKeywords.join(', ') ?? current.skillKeywords,
        skillTags: saved?.tags.join(', ') ?? current.skillTags,
      }))
      setNotice('Skill saved')
      await loadManagementData()
    })
  }

  async function deleteSkill(id: string) {
    await withBusy(`skill-delete-${id}`, async () => {
      await deleteJson(`/api/agent-skills?id=${encodeURIComponent(id)}`)
      await loadManagementData()
    })
  }

  async function exportSkill(skill: AgentSkillRow) {
    await withBusy(`skill-export-${skill.id}`, async () => {
      const response = await fetch(`/api/agent-skills?export=true&id=${encodeURIComponent(skill.id)}`)
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(payload.error ?? response.statusText)
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${skill.name}.agent-skill.json`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      URL.revokeObjectURL(url)
    })
  }

  async function handlePreviewSkillsImport(files: FileList | null) {
    if (!files || files.length === 0) return
    await withBusy('skill-import-validate', async () => {
      const file = files[0]
      const text = await file.text()
      const bundle = parseSkillImportBundle(text)
      const response = await fetch('/api/agent-skills/import/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-org-id': importOrganizationId,
          'x-org-role': importRole,
        },
        body: JSON.stringify(bundle),
      })
      const payload = (await response.json().catch(() => ({}))) as { governance?: CapabilityImportGovernance; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!payload.governance) throw new Error('Import validation did not return a governance payload')
      setSkillImportDraft({
        fileName: file.name,
        bundle,
        governance: payload.governance,
      })
      setNotice(`Preflight ready for ${file.name}`)
    })
  }

  async function handleConfirmSkillsImport() {
    if (!skillImportDraft) return
    await withBusy('skill-import', async () => {
      const response = await fetch('/api/agent-skills/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-org-id': importOrganizationId,
          'x-org-role': importRole,
        },
        body: JSON.stringify(skillImportDraft.bundle),
      })
      const payload = (await response.json().catch(() => ({}))) as { summary?: { created: number; skipped: number; overwritten: number }; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      const summary = payload.summary
      setNotice(`Import complete: ${summary?.created ?? 0} created, ${summary?.overwritten ?? 0} overwritten, ${summary?.skipped ?? 0} skipped`)
      setSkillImportDraft(null)
      await loadManagementData()
    })
  }

  function clearSkillImportDraft() {
    setSkillImportDraft(null)
  }

  async function handleImportSkills(files: FileList | null) {
    await handlePreviewSkillsImport(files)
  }

  function loadSkillIntoEditor(skill: AgentSkillRow) {
    setForms((current) => ({
      ...current,
      skillId: skill.id,
      skillName: skill.name,
      skillDescription: skill.description,
      skillContent: skill.content,
      skillAgentId: skill.agentId ?? '',
      skillKeywords: skill.triggerKeywords.join(', '),
      skillTags: skill.tags.join(', '),
    }))
  }

  async function handleMemorySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('memory-search', async () => {
      await loadManagementData({ projectId: forms.memoryProjectId, search: forms.memorySearch })
    })
  }

  async function archiveMemory(id: string) {
    await withBusy(`memory-${id}`, async () => {
      await deleteJson(`/api/project-memories?id=${encodeURIComponent(id)}`)
      await loadManagementData()
    })
  }

  async function handleCreateReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('review-create', async () => {
      await postJson('/api/review-cycles', {
        revieweeAgentId: forms.reviewAgentId.trim(),
        conversationId: forms.reviewConversationId.trim(),
        trigger: 'manual',
        reviewPrompt: forms.reviewPrompt.trim() || undefined,
      })
      setForms((current) => ({ ...current, reviewPrompt: '' }))
      await loadManagementData()
    })
  }

  async function runAction(url: string, label: string, body?: unknown) {
    await withBusy(label, async () => {
      await postJson(url, body ?? {})
      setNotice(`${label} submitted`)
      await loadManagementData()
    })
  }

  async function openReview(id: string) {
    await withBusy(`review-${id}`, async () => {
      const payload = await fetchJson<{ cycle: ReviewCycleRow }>(`/api/review-cycles/${id}`)
      setNotice(`Review ${payload.cycle.id}: ${payload.cycle.status}`)
    })
  }

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('project-create', async () => {
      const payload = await postJson('/api/projects', {
        name: forms.projectName.trim(),
        goal: forms.projectGoal.trim(),
        autonomyLevel: 1,
      }) as { project?: ProjectRow }
      const projectId = payload.project?.id ?? ''
      setForms((current) => ({ ...current, projectName: '', projectGoal: '', activeProjectId: projectId || current.activeProjectId }))
      await loadManagementData(projectId ? { activeProjectId: projectId } : undefined)
    })
  }

  async function selectProject(projectId: string) {
    setForms((current) => ({ ...current, activeProjectId: projectId }))
    await withBusy(`project-select-${projectId}`, async () => {
      await loadManagementData({ activeProjectId: projectId })
    })
  }

  async function handleCreateProjectTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before creating tasks')
      return
    }
    await withBusy('project-task-create', async () => {
      await postJson(`/api/projects/${encodeURIComponent(projectId)}/tasks`, {
        title: forms.taskTitle.trim(),
        dependsOnTaskIds: splitList(forms.taskDependsOn),
      })
      setForms((current) => ({ ...current, taskTitle: '', taskDependsOn: '' }))
      await loadManagementData()
    })
  }

  async function claimProjectTask() {
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before claiming tasks')
      return
    }
    await withBusy('project-task-claim', async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leaseOwner: forms.taskLeaseOwner.trim() || 'operator' }),
      })
      if (response.status === 204) {
        setNotice('No ready project task')
      } else if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(payload.error ?? response.statusText)
      } else {
        setNotice('Task claimed')
      }
      await loadManagementData()
    })
  }

  async function completeProjectTask(task: ProjectTaskRow) {
    await withBusy(`project-task-complete-${task.id}`, async () => {
      await postJson(`/api/project-tasks/${encodeURIComponent(task.id)}/complete`, {
        expectedVersion: task.version,
      })
      await loadManagementData()
    })
  }

  async function handleCreateProjectApproval(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectId = forms.activeProjectId.trim()
    if (!projectId) {
      setError('Select a project before creating approvals')
      return
    }
    await withBusy('project-approval-create', async () => {
      let request: Record<string, unknown>
      try {
        request = JSON.parse(forms.approvalRequest) as Record<string, unknown>
      } catch {
        throw new Error('Approval request must be valid JSON')
      }
      await postJson(`/api/projects/${encodeURIComponent(projectId)}/approvals`, {
        riskLevel: forms.approvalRiskLevel,
        request,
      })
      await loadManagementData()
    })
  }

  async function resolveProjectApproval(approval: ProjectApprovalRow, status: 'APPROVED' | 'REJECTED') {
    await withBusy(`project-approval-${approval.id}`, async () => {
      await postJson(`/api/project-approvals/${encodeURIComponent(approval.id)}/resolve`, {
        expectedVersion: approval.version,
        status,
        resolvedBy: 'operator',
      })
      await loadManagementData()
    })
  }

  function validateProfileConfig() {
    const active = data.profiles.find((profile) => profile.isActive)
    setNotice(active ? `Active profile selected: ${active.name}` : 'No active profile selected')
  }

  const skillTags = useMemo(() => {
    const all = data.agentSkills.flatMap((skill) => skill.tags ?? [])
    return [...new Set(all)].sort()
  }, [data.agentSkills])

  const filteredSkills = useMemo(() => {
    let items = data.agentSkills
    if (skillTagFilter) {
      items = items.filter((skill) => (skill.tags ?? []).includes(skillTagFilter))
    }
    if (skillSearch.trim()) {
      const query = skillSearch.trim().toLowerCase()
      items = items.filter(
        (skill) =>
          skill.name.toLowerCase().includes(query) ||
          skill.description.toLowerCase().includes(query) ||
          skill.triggerKeywords.some((kw) => kw.toLowerCase().includes(query)),
      )
    }
    return items
  }, [data.agentSkills, skillSearch, skillTagFilter])

  return (
    <main className="h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-normal sm:text-3xl">AgentHub 2.0 Management</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Automation, profiles, notifications, reviews, mutations, memory, skills, and instances.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/management/mutations"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <Zap className="size-3.5" />
              Mutations
            </Link>
            <Link
              href="/management/mesh"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <Monitor className="size-3.5" />
              Mesh
            </Link>
            <Link
              href="/management/helm-chart"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <Boxes className="size-3.5" />
              Helm
            </Link>
            <Link
              href="/management/billing"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <DollarSign className="size-3.5" />
              Billing
            </Link>
            <Link
              href="/management/cloud"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <Cloud className="size-3.5" />
              Cloud
            </Link>
            <Link href="/" className="inline-flex h-9 items-center rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Back to AgentHub
            </Link>
          </div>
        </header>

        {error ? <Banner tone="error">{error}</Banner> : null}
        {notice ? <Banner tone="info">{notice}</Banner> : null}

        <section className="grid gap-3 grid-cols-2 sm:grid-cols-4">
          <Metric label="Enabled automations" value={enabledCronJobs} total={data.cronJobs.length} />
          <Metric label="Active profiles" value={activeProfiles} total={data.profiles.length} />
          <Metric label="Enabled channels" value={enabledChannels} total={data.notificationChannels.length} />
          <Metric label="Open reviews" value={openReviewCycles} total={data.reviewCycles.length} />
        </section>

        {loading ? (
          <div className="flex h-40 items-center justify-center rounded-xl border bg-card">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel
              icon={<FolderKanban className="size-4 text-muted-foreground" />}
              title="Projects"
              description="Create PAAC projects, manage task leases, approvals, and event history."
            >
              <form onSubmit={(event) => void handleCreateProject(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Project name" value={forms.projectName} onChange={(value) => updateForm('projectName', value)} required />
                  <TextField label="Project goal" value={forms.projectGoal} onChange={(value) => updateForm('projectGoal', value)} required />
                </div>
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'project-create'}>
                  {busy === 'project-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create project
                </Button>
              </form>
              <ItemList
                empty="No PAAC projects recorded."
                items={data.projects.map((project) => ({
                  id: project.id,
                  title: project.name,
                  meta: `${project.status} · v${project.version}`,
                  detail: project.goal,
                  actionLabel: project.id === forms.activeProjectId ? 'Selected' : 'Select project',
                  onAction: () => void selectProject(project.id),
                }))}
              />
              <form onSubmit={(event) => void handleCreateProjectTask(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-3">
                  <TextField label="Task title" value={forms.taskTitle} onChange={(value) => updateForm('taskTitle', value)} required />
                  <TextField label="Depends on task IDs" value={forms.taskDependsOn} onChange={(value) => updateForm('taskDependsOn', value)} />
                  <TextField label="Lease owner" value={forms.taskLeaseOwner} onChange={(value) => updateForm('taskLeaseOwner', value)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={busy === 'project-task-create'}>
                    {busy === 'project-task-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                    Create task
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void claimProjectTask()} disabled={busy === 'project-task-claim'}>
                    {busy === 'project-task-claim' ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                    Claim ready task
                  </Button>
                </div>
              </form>
              <ItemList
                empty={forms.activeProjectId ? 'No tasks for selected project.' : 'Select a project to load tasks.'}
                items={data.projectTasks.map((task) => ({
                  id: task.id,
                  title: task.title,
                  meta: `${task.status} · v${task.version}`,
                  detail: task.leaseOwner ? `lease ${task.leaseOwner} until ${formatTime(task.leaseExpiresAt)}` : task.kind,
                  actionLabel: task.status === 'COMPLETED' ? undefined : 'Complete',
                  onAction: task.status === 'COMPLETED' ? undefined : () => void completeProjectTask(task),
                }))}
              />
              <form onSubmit={(event) => void handleCreateProjectApproval(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-[140px_1fr]">
                  <label className="grid gap-1 text-xs font-medium">
                    Risk
                    <select value={forms.approvalRiskLevel} onChange={(event) => updateForm('approvalRiskLevel', event.currentTarget.value as ManagementForms['approvalRiskLevel'])} className="h-9 rounded-md border bg-background px-2 text-sm font-normal">
                      <option value="low">low</option>
                      <option value="medium">medium</option>
                      <option value="high">high</option>
                    </select>
                  </label>
                  <TextField label="Approval request JSON" value={forms.approvalRequest} onChange={(value) => updateForm('approvalRequest', value)} required />
                </div>
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'project-approval-create'}>
                  {busy === 'project-approval-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create approval
                </Button>
              </form>
              <ItemList
                empty="No approvals for selected project."
                items={data.projectApprovals.map((approval) => ({
                  id: approval.id,
                  title: JSON.stringify(approval.request),
                  meta: `${approval.status} · ${approval.riskLevel}`,
                  detail: approval.decisionReason ?? formatTime(approval.createdAt),
                  actionLabel: approval.status === 'REQUESTED' ? 'Approve' : undefined,
                  onAction: approval.status === 'REQUESTED' ? () => void resolveProjectApproval(approval, 'APPROVED') : undefined,
                  secondaryActionLabel: approval.status === 'REQUESTED' ? 'Reject' : undefined,
                  onSecondaryAction: approval.status === 'REQUESTED' ? () => void resolveProjectApproval(approval, 'REJECTED') : undefined,
                }))}
              />
              <ItemList
                empty="No project events for selected project."
                items={data.projectEvents.map((event) => ({
                  id: event.id,
                  title: event.type,
                  meta: event.actorType,
                  detail: JSON.stringify(event.payload),
                }))}
              />
            </Panel>

            <Panel
              icon={<Wrench className="size-4 text-muted-foreground" />}
              title="Skill editor"
              description="Create, update, bind, tune trigger keywords, and review import governance before mutation."
            >
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-accent">
                  <Upload className="size-3.5" />
                  Review import file
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => void handleImportSkills(e.target.files)}
                    disabled={busy === 'skill-import' || busy === 'skill-import-validate'}
                  />
                </label>
              </div>
              {skillImportDraft ? (
                <div className="grid gap-3 rounded-md border bg-background p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Preflight</div>
                      <div className="mt-1 text-sm font-semibold">{skillImportDraft.fileName}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {skillImportDraft.bundle.skills.length} skills · {skillImportDraft.governance.capabilityFamily} capability · {skillImportDraft.governance.permissionSummary.currentRole} role
                      </div>
                    </div>
                    <Badge variant="outline" className="border-white/15 text-slate-200">
                      {skillImportDraft.governance.compatibility.status}
                    </Badge>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-md border bg-card px-3 py-2">
                      <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Source</div>
                      <div className="mt-1 text-sm font-medium">{skillImportDraft.governance.sourceType}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {skillImportDraft.governance.sourceId}@{skillImportDraft.governance.sourceVersion.slice(0, 12)}
                      </div>
                    </div>
                    <div className="rounded-md border bg-card px-3 py-2">
                      <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Permission</div>
                      <div className="mt-1 text-sm font-medium">{skillImportDraft.governance.permissionSummary.message}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        Target {skillImportDraft.governance.targetOrganizationId} · {skillImportDraft.governance.targetRole}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-md border bg-card px-3 py-2">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Compatibility matrix</div>
                    <div className="mt-2 grid gap-2">
                      {skillImportDraft.governance.compatibility.checks.map((check) => (
                        <div key={check.label} className="rounded-md border bg-background px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-sm font-medium">{check.label}</div>
                            <Badge variant="outline" className="border-white/15 text-slate-200">
                              {check.result}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{check.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-md border bg-card px-3 py-2">
                      <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Provenance</div>
                      <div className="mt-1 break-all text-xs text-muted-foreground">{skillImportDraft.governance.provenanceRef}</div>
                    </div>
                    <div className="rounded-md border bg-card px-3 py-2">
                      <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Rollback</div>
                      <div className="mt-1 break-all text-xs text-muted-foreground">{skillImportDraft.governance.rollbackRef}</div>
                    </div>
                    <div className="rounded-md border bg-card px-3 py-2">
                      <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Source refs</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {skillImportDraft.governance.sourceRefs.map((ref) => (
                          <Badge key={ref} variant="outline" className="border-white/10 text-[10px] text-slate-200">
                            {ref}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                  <Banner tone={skillImportDraft.governance.sourceType === 'external' ? 'error' : 'info'}>
                    External capability sources stay default-off. {skillImportDraft.governance.sourceType === 'external' ? 'This bundle is blocked until the gate is explicitly opened.' : 'Registry bundles are the supported path for the first POC.'}
                  </Banner>
                  {skillImportDraft.governance.compatibility.status !== 'PASS' ? (
                    <Banner tone="error">
                      {skillImportDraft.governance.compatibility.checks.find((check) => check.result === 'FAIL')?.message ?? 'Import is blocked until the compatibility matrix is PASS.'}
                    </Banner>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy === 'skill-import' || busy === 'skill-import-validate' || skillImportDraft.governance.compatibility.status !== 'PASS'}
                      onClick={() => void handleConfirmSkillsImport()}
                    >
                      {busy === 'skill-import' ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                      Confirm import
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={clearSkillImportDraft} disabled={busy === 'skill-import' || busy === 'skill-import-validate'}>
                      Clear review
                    </Button>
                  </div>
                </div>
              ) : null}
              <form onSubmit={(event) => void handleSaveSkill(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Skill name" value={forms.skillName} onChange={(value) => updateForm('skillName', value)} required />
                  <TextField label="Bind agent ID" value={forms.skillAgentId} onChange={(value) => updateForm('skillAgentId', value)} placeholder="global if empty" />
                </div>
                <TextField label="Description" value={forms.skillDescription} onChange={(value) => updateForm('skillDescription', value)} />
                <TextField label="Keywords" value={forms.skillKeywords} onChange={(value) => updateForm('skillKeywords', value)} placeholder="release, review" />
                <TextField label="Tags" value={forms.skillTags} onChange={(value) => updateForm('skillTags', value)} placeholder="ops, e2e" />
                <TextAreaField label="Skill content" value={forms.skillContent} onChange={(value) => updateForm('skillContent', value)} required />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={busy === 'skill'}>
                    {busy === 'skill' ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                    Save skill
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setForms((current) => ({ ...current, skillId: '', skillName: '', skillDescription: '', skillContent: '', skillAgentId: '', skillKeywords: '', skillTags: '' }))}>
                    New skill
                  </Button>
                </div>
              </form>
              <div className="grid gap-2 rounded-md border bg-background p-3">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search skills by name, description, or keywords..."
                    value={skillSearch}
                    onChange={(e) => {
                      setSkillSearch(e.currentTarget.value)
                      setSkillTagFilter(null)
                    }}
                    className="h-9 w-full rounded-md border bg-background pl-8 pr-3 text-sm outline-none transition focus:border-foreground/30"
                  />
                </div>
                {skillTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSkillTagFilter(null)}
                      className={`rounded-md border px-2 py-0.5 text-[11px] transition hover:bg-accent ${
                        skillTagFilter === null ? 'border-primary/40 bg-primary/10 text-primary' : 'text-muted-foreground'
                      }`}
                    >
                      All
                    </button>
                    {skillTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSkillTagFilter(skillTagFilter === tag ? null : tag)}
                        className={`rounded-md border px-2 py-0.5 text-[11px] transition hover:bg-accent ${
                          skillTagFilter === tag
                            ? 'border-primary/40 bg-primary/10 text-primary'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <ItemList
                empty="No skills registered."
                items={filteredSkills.map((skill) => ({
                  id: skill.id,
                  title: skill.name,
                  meta: skill.agentId ?? 'global',
                  detail: `${skill.description} · ${skill.triggerKeywords.join(', ') || 'no keywords'}`,
                  actionLabel: 'Edit skill',
                  onAction: () => loadSkillIntoEditor(skill),
                  secondaryActionLabel: 'Delete skill',
                  secondaryActionIcon: <Trash2 className="size-3.5" />,
                  onSecondaryAction: () => void deleteSkill(skill.id),
                  tertiaryActionLabel: 'Export JSON',
                  tertiaryActionIcon: <Download className="size-3.5" />,
                  onTertiaryAction: () => void exportSkill(skill),
                }))}
              />
            </Panel>

            <Panel
              icon={<Search className="size-4 text-muted-foreground" />}
              title="Project memory"
              description="Search scoped memories and archive stale entries."
            >
              <form onSubmit={(event) => void handleMemorySearch(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-3">
                  <TextField label="Project filter" value={forms.memoryProjectId} onChange={(value) => updateForm('memoryProjectId', value)} />
                  <TextField label="Memory search" value={forms.memorySearch} onChange={(value) => updateForm('memorySearch', value)} />
                  <label className="grid gap-1 text-xs font-medium">
                    Type
                    <select value={forms.memoryType} onChange={(event) => updateForm('memoryType', event.currentTarget.value)} className="h-9 rounded-md border bg-background px-2 text-sm font-normal">
                      <option value="">all</option>
                      <option value="fact">fact (事实)</option>
                      <option value="decision">decision (决策)</option>
                      <option value="lesson">lesson (教训)</option>
                      <option value="convention">convention (约定)</option>
                    </select>
                  </label>
                </div>
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'memory-search'}>
                  {busy === 'memory-search' ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
                  Search memory
                </Button>
              </form>
              <ItemList
                empty="No project memories recorded."
                items={data.projectMemories.map((memory) => ({
                  id: memory.id,
                  title: memory.content,
                  meta: `${memory.type} · ${memory.source}`,
                  detail: memory.projectId,
                  actionLabel: 'Archive memory',
                  actionIcon: <Trash2 className="size-3.5" />,
                  onAction: () => void archiveMemory(memory.id),
                }))}
              />
            </Panel>

            <Panel icon={<CalendarClock className="size-4 text-muted-foreground" />} title="Automation" description="Scheduled runs, failure status, and retry entrypoints.">
            {isEnabled('cron') && (<>
              <form onSubmit={(event) => void handleCreateCronJob(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Name" value={forms.cronName} onChange={(value) => updateForm('cronName', value)} placeholder="daily-review" required />
                  <TextField label="Schedule" value={forms.cronSchedule} onChange={(value) => updateForm('cronSchedule', value)} placeholder="1 day" required />
                  <TextField label="Agent ID" value={forms.cronAgentId} onChange={(value) => updateForm('cronAgentId', value)} required />
                  <TextField label="Conversation ID" value={forms.cronConversationId} onChange={(value) => updateForm('cronConversationId', value)} required />
                </div>
                <TextAreaField label="Prompt" value={forms.cronPrompt} onChange={(value) => updateForm('cronPrompt', value)} required />
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'cron'}>
                  {busy === 'cron' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create cron job
                </Button>
              </form>
              <ItemList
                empty="No cron jobs registered."
                items={data.cronJobs.map((job) => ({
                  id: job.id,
                  title: job.name,
                  meta: `${job.lastRunStatus ?? 'never'} · ${job.enabled ? 'enabled' : 'disabled'}`,
                  detail: `schedule ${job.schedule} · last ${formatTime(job.lastRunAt)} · next ${formatTime(job.nextRunAt)}`,
                  actionLabel: 'Retry cron',
                  actionIcon: <RefreshCw className="size-3.5" />,
                  onAction: () => void runAction(`/api/cron-jobs/${job.id}/run`, 'Retry cron'),
                }))}
              />
            </>)}
            {isEnabled('webhook') && (<>
              <form onSubmit={(event) => void handleCreateWebhook(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Webhook name" value={forms.webhookName} onChange={(value) => updateForm('webhookName', value)} placeholder="github-pr-opened" required />
                  <TextField label="Path" value={forms.webhookPath} onChange={(value) => updateForm('webhookPath', value)} placeholder="github-pr-opened" required />
                  <TextField label="Secret" value={forms.webhookSecret} onChange={(value) => updateForm('webhookSecret', value)} required />
                  <TextField label="Agent ID" value={forms.webhookAgentId} onChange={(value) => updateForm('webhookAgentId', value)} required />
                  <TextField label="Conversation ID" value={forms.webhookConversationId} onChange={(value) => updateForm('webhookConversationId', value)} required />
                </div>
                <TextAreaField label="Prompt" value={forms.webhookPrompt} onChange={(value) => updateForm('webhookPrompt', value)} required />
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'webhook'}>
                  {busy === 'webhook' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create webhook
                </Button>
              </form>
              <ItemList
                empty="No webhooks registered."
                items={data.webhookSubscriptions.map((sub) => ({
                  id: sub.id,
                  title: sub.name,
                  meta: sub.enabled ? 'signed' : 'disabled',
                  detail: `/api/webhooks/${sub.path}`,
                }))}
              />
            </>)}
            </Panel>

            <Panel icon={<ClipboardCheck className="size-4 text-muted-foreground" />} title="Review cycles" description="Create reviews, inspect details, and resolve completed cycles.">
              <form onSubmit={(event) => void handleCreateReview(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Reviewee agent ID" value={forms.reviewAgentId} onChange={(value) => updateForm('reviewAgentId', value)} required />
                  <TextField label="Review conversation ID" value={forms.reviewConversationId} onChange={(value) => updateForm('reviewConversationId', value)} required />
                </div>
                <TextAreaField label="Review prompt" value={forms.reviewPrompt} onChange={(value) => updateForm('reviewPrompt', value)} />
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'review-create'}>
                  {busy === 'review-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create review
                </Button>
              </form>
              <ItemList
                empty="No review cycles recorded."
                items={data.reviewCycles.map((cycle) => ({
                  id: cycle.id,
                  title: `${cycle.revieweeAgentId} · ${cycle.trigger}`,
                  meta: cycle.status,
                  detail: cycle.feedback ?? (cycle.completedAt ? `completed ${formatTime(cycle.completedAt)}` : `created ${formatTime(cycle.createdAt)}`),
                  actionLabel: 'Open review',
                  onAction: () => void openReview(cycle.id),
                  secondaryActionLabel: 'Resolve approved',
                  onSecondaryAction: () => void runAction(`/api/review-cycles/${cycle.id}/resolve`, 'Resolve approved', { resolution: 'approved' }),
                }))}
              />
            </Panel>

            <Panel icon={<UserRoundCog className="size-4 text-muted-foreground" />} title="Profiles" description="Named operating configurations and validation status.">
              <form onSubmit={(event) => void handleCreateProfile(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <TextField label="Name" value={forms.profileName} onChange={(value) => updateForm('profileName', value)} placeholder="Operator" required />
                <TextField label="Description" value={forms.profileDescription} onChange={(value) => updateForm('profileDescription', value)} />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={busy === 'profile'}>
                    {busy === 'profile' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                    Create profile
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={validateProfileConfig}>
                    <CheckCircle2 className="size-3.5" />
                    Check active profile
                  </Button>
                </div>
              </form>
              <ItemList
                empty="No profiles registered."
                items={data.profiles.map((profile) => ({
                  id: profile.id,
                  title: profile.name,
                  meta: profile.isActive ? 'active' : 'inactive',
                }))}
              />
            </Panel>

            {isEnabled('notification') && (
            <Panel
              icon={<Bell className="size-4 text-muted-foreground" />}
              title="Notifications"
              description="Delivery channels with signature and test-send entrypoints. Email delivery uses SMTP_* env vars."
            >
              <form onSubmit={(event) => void handleCreateNotificationChannel(event)} className="grid gap-2 rounded-md border bg-background p-3">
                <div className="grid gap-2 md:grid-cols-2">
                  <TextField label="Name" value={forms.channelName} onChange={(value) => updateForm('channelName', value)} placeholder="team-webhook" required />
                  <label className="grid gap-1 text-xs font-medium">
                    Type
                    <select value={forms.channelType} onChange={(event) => updateForm('channelType', event.currentTarget.value as NotificationChannelSummary['type'])} className="h-9 rounded-md border bg-background px-2 text-sm font-normal">
                      <option value="webhook">webhook</option>
                      <option value="email">email</option>
                      <option value="feishu">feishu</option>
                      <option value="telegram">telegram</option>
                    </select>
                  </label>
                </div>
                {forms.channelType === 'webhook' && (
                  <>
                    <TextField
                      label="Webhook URL"
                      value={forms.channelUrl}
                      onChange={(value) => updateForm('channelUrl', value)}
                      placeholder="https://example.com/hook"
                      required
                    />
                    <TextField
                      label="Signing secret"
                      value={forms.channelSecret}
                      onChange={(value) => updateForm('channelSecret', value)}
                      placeholder="optional secret"
                    />
                  </>
                )}
                {forms.channelType === 'feishu' && (
                  <TextField
                    label="Feishu webhook URL"
                    value={forms.channelUrl}
                    onChange={(value) => updateForm('channelUrl', value)}
                    placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/xxx"
                    required
                  />
                )}
                {forms.channelType === 'email' && (
                  <TextField
                    label="Email address"
                    value={forms.channelEmail}
                    onChange={(value) => updateForm('channelEmail', value)}
                    placeholder="team@example.com"
                    required
                  />
                )}
                {forms.channelType === 'telegram' && (
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextField
                      label="Bot token"
                      value={forms.channelTelegramToken}
                      onChange={(value) => updateForm('channelTelegramToken', value)}
                      placeholder="123456:ABC..."
                      required
                    />
                    <TextField
                      label="Chat ID"
                      value={forms.channelTelegramChatId}
                      onChange={(value) => updateForm('channelTelegramChatId', value)}
                      placeholder="-1001234567890"
                      required
                    />
                  </div>
                )}
                <Button type="submit" size="sm" className="w-fit" disabled={busy === 'notification'}>
                  {busy === 'notification' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create channel
                </Button>
              </form>
              <ItemList
                empty="No notification channels registered."
                items={data.notificationChannels.map((channel) => ({
                  id: channel.id,
                  title: channel.name,
                  meta: `${channel.type} · ${channel.hasSecret ? 'signed' : 'unsigned'}`,
                  detail: `${channel.enabled ? 'enabled' : 'disabled'} · ${channel.hasTarget ? 'target configured' : 'missing target'}`,
                  actionLabel: 'Test notification',
                  actionIcon: <Bell className="size-3.5" />,
                  onAction: () => void runAction(`/api/notification-channels/${channel.id}/test`, 'Test notification'),
                }))}
              />
            </Panel>
            )}

            <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="实例" description="查看实例信息，导出当前数据或从备份文件导入实例。">
              <InstancePanel />
            </Panel>
          </div>
        )}
      </div>
    </main>
  )
}

function Panel({
  icon,
  title,
  description,
  children,
  defaultOpen = false,
}: {
  icon: React.ReactNode
  title: string
  description: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  return (
    <details className="group rounded-xl border bg-card p-3 shadow-sm" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-lg px-2 py-1.5 outline-none transition hover:bg-muted/50 group-open:mb-3">
        <div className="flex min-w-0 items-start gap-2">
          <div className="mt-0.5">{icon}</div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{title}</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="mt-0.5 shrink-0 text-xs text-muted-foreground transition group-open:rotate-180">⌄</div>
      </summary>
      <div className="space-y-3 px-2 pb-2">{children}</div>
    </details>
  )
}

function Banner({ tone, children }: { tone: 'error' | 'info'; children: React.ReactNode }) {
  const classes =
    tone === 'error'
      ? 'border-destructive/30 bg-destructive/5 text-destructive'
      : 'border-primary/30 bg-primary/5 text-foreground'
  return <div className={`rounded-md border px-3 py-2 text-sm ${classes}`}>{children}</div>
}

function Metric({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <div className="rounded-md border bg-card px-3 py-2">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">
        {value}
        <span className="text-sm font-normal text-muted-foreground"> / {total}</span>
      </div>
    </div>
  )
}

function ItemList({
  empty,
  items,
}: {
  empty: string
  items: Array<{
    id: string
    title: string
    meta: string
    detail?: string
    actionLabel?: string
    actionIcon?: React.ReactNode
    onAction?: () => void
    secondaryActionLabel?: string
    secondaryActionIcon?: React.ReactNode
    onSecondaryAction?: () => void
    tertiaryActionLabel?: string
    tertiaryActionIcon?: React.ReactNode
    onTertiaryAction?: () => void
  }>
}) {
  if (items.length === 0) {
    return <div className="rounded-md border px-3 py-6 text-center text-xs text-muted-foreground">{empty}</div>
  }

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.id} className="rounded-md border bg-background px-3 py-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{item.title}</div>
              {item.detail ? <div className="mt-0.5 truncate text-xs text-muted-foreground">{item.detail}</div> : null}
            </div>
            <span className="shrink-0 rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">{item.meta}</span>
          </div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <code className="min-w-0 truncate text-[10px] text-muted-foreground">{item.id}</code>
            <div className="flex flex-wrap gap-1 sm:justify-end">
              {item.actionLabel && item.onAction ? (
                <Button type="button" variant="outline" size="sm" onClick={item.onAction}>
                  {item.actionIcon}
                  {item.actionLabel}
                </Button>
              ) : null}
              {item.secondaryActionLabel && item.onSecondaryAction ? (
                <Button type="button" variant="outline" size="sm" onClick={item.onSecondaryAction}>
                  {item.secondaryActionIcon}
                  {item.secondaryActionLabel}
                </Button>
              ) : null}
              {item.tertiaryActionLabel && item.onTertiaryAction ? (
                <Button type="button" variant="outline" size="sm" onClick={item.onTertiaryAction}>
                  {item.tertiaryActionIcon}
                  {item.tertiaryActionLabel}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
}) {
  return (
    <label className="grid gap-1 text-xs font-medium">
      {label}
      <Input value={value} onChange={(event) => onChange(event.currentTarget.value)} placeholder={placeholder} required={required} className="text-sm font-normal" />
    </label>
  )
}

function TextAreaField({
  label,
  value,
  onChange,
  required,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}) {
  return (
    <label className="grid gap-1 text-xs font-medium">
      {label}
      <textarea value={value} onChange={(event) => onChange(event.currentTarget.value)} required={required} className="min-h-20 rounded-md border bg-background px-3 py-2 text-sm font-normal outline-none transition focus:border-foreground/30" />
    </label>
  )
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  const payload = (await response.json().catch(() => ({}))) as T
  if (!response.ok) {
    const error = typeof payload === 'object' && payload && 'error' in payload ? String(payload.error) : response.statusText
    throw new Error(`${url}: ${error}`)
  }
  return payload
}

async function postJson(url: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) {
    throw new Error(payload.error ? `${url}: ${payload.error}` : `${url}: ${response.statusText}`)
  }
  return payload
}

async function deleteJson(url: string): Promise<unknown> {
  const response = await fetch(url, { method: 'DELETE' })
  const payload = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) {
    throw new Error(payload.error ? `${url}: ${payload.error}` : `${url}: ${response.statusText}`)
  }
  return payload
}

function parseSkillImportBundle(text: string): SkillImportBundle {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Invalid JSON file')
  }

  if (Array.isArray(raw)) {
    return {
      skills: raw.map((item) => normalizeSkillImportEntry(item)),
      overwrite: false,
      sourceType: 'registry',
    }
  }

  if (raw && typeof raw === 'object') {
    const candidate = raw as Record<string, unknown>
    if ('skills' in candidate && Array.isArray(candidate.skills)) {
      return {
        skills: candidate.skills.map((item) => normalizeSkillImportEntry(item)),
        overwrite: typeof candidate.overwrite === 'boolean' ? candidate.overwrite : false,
        sourceType: candidate.sourceType === 'external' ? 'external' : 'registry',
        sourceRef: typeof candidate.sourceRef === 'string' ? candidate.sourceRef : undefined,
        sourceVersion: typeof candidate.sourceVersion === 'string' ? candidate.sourceVersion : undefined,
      }
    }

    if (typeof candidate.name === 'string' && typeof candidate.content === 'string') {
      return {
        skills: [normalizeSkillImportEntry(candidate)],
        overwrite: typeof candidate.overwrite === 'boolean' ? candidate.overwrite : false,
        sourceType: candidate.sourceType === 'external' ? 'external' : 'registry',
        sourceRef: typeof candidate.sourceRef === 'string' ? candidate.sourceRef : undefined,
        sourceVersion: typeof candidate.sourceVersion === 'string' ? candidate.sourceVersion : undefined,
      }
    }
  }

  throw new Error('Unsupported skill import file format')
}

function normalizeSkillImportEntry(item: unknown): SkillImportEntry {
  if (!item || typeof item !== 'object') {
    throw new Error('Invalid skill entry in import file')
  }

  const candidate = item as Record<string, unknown>
  const name = typeof candidate.name === 'string' ? candidate.name.trim() : ''
  const content = typeof candidate.content === 'string' ? candidate.content.trim() : ''
  if (!name || !content) {
    throw new Error('Each imported skill needs a name and content')
  }

  return {
    name,
    description: typeof candidate.description === 'string' ? candidate.description : '',
    content,
    triggerKeywords: normalizeStringArray(candidate.triggerKeywords),
    tags: normalizeStringArray(candidate.tags),
    agentId: typeof candidate.agentId === 'string' && candidate.agentId.trim() ? candidate.agentId.trim() : null,
  }
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
}

function normalizeRole(value: string | null): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function buildNotificationChannelConfig(forms: ManagementForms): Record<string, string> | null {
  switch (forms.channelType) {
    case 'webhook': {
      const url = forms.channelUrl.trim()
      if (!url) return null
      const secret = forms.channelSecret.trim()
      return secret ? { url, secret } : { url }
    }
    case 'feishu': {
      const url = forms.channelUrl.trim()
      if (!url) return null
      return { url }
    }
    case 'email': {
      const email = forms.channelEmail.trim()
      if (!email) return null
      return { email }
    }
    case 'telegram': {
      const token = forms.channelTelegramToken.trim()
      const chatId = forms.channelTelegramChatId.trim()
      if (!token || !chatId) return null
      return { token, chat_id: chatId }
    }
  }
}

function formatTime(value: number | null): string {
  if (!value) return 'not scheduled'
  return new Date(value).toLocaleString()
}

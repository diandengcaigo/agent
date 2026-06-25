'use client'

import {
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UserRoundCog,
  Wrench,
} from 'lucide-react'
import Link from 'next/link'
import { FormEvent, useEffect, useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type {
  AgentSkillRow,
  CronJobRow,
  NotificationChannelRow,
  ProfileRow,
  ProjectMemoryRow,
  ReviewCycleRow,
  WebhookSubscriptionRow,
} from '@/db/schema'

type CronJobsResponse = { jobs: CronJobRow[] } | { error: string }
type ReviewCyclesResponse = { cycles: ReviewCycleRow[] } | { error: string }
type WebhookSubscriptionsResponse = { subscriptions: WebhookSubscriptionRow[] } | { error: string }
type AgentSkillsResponse = { skills: AgentSkillRow[] } | { error: string }
type ProjectMemoriesResponse = { memories: ProjectMemoryRow[] } | { error: string }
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
}

export default function ManagementPage() {
  const [data, setData] = useState<ManagementData>({
    cronJobs: [],
    webhookSubscriptions: [],
    profiles: [],
    notificationChannels: [],
    reviewCycles: [],
    agentSkills: [],
    projectMemories: [],
  })
  const [forms, setForms] = useState<ManagementForms>(EMPTY_FORMS)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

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

  async function loadManagementData(memoryOverride?: { projectId?: string; search?: string; type?: string }) {
    setError(null)
    const projectId = memoryOverride?.projectId ?? forms.memoryProjectId
    const search = memoryOverride?.search ?? forms.memorySearch
    const type = memoryOverride?.type ?? forms.memoryType
    const memoryParams = new URLSearchParams()
    if (projectId.trim()) memoryParams.set('projectId', projectId.trim())
    if (search.trim()) memoryParams.set('q', search.trim())
    if (type.trim()) memoryParams.set('type', type.trim())
    const memoryUrl = memoryParams.size > 0 ? `/api/project-memories?${memoryParams}` : '/api/project-memories'

    const [
      cronJobs,
      webhookSubscriptions,
      profiles,
      notificationChannels,
      reviewCycles,
      agentSkills,
      projectMemories,
    ] = await Promise.all([
      fetchJson<CronJobsResponse>('/api/cron-jobs'),
      fetchJson<WebhookSubscriptionsResponse>('/api/webhook-subscriptions'),
      fetchJson<ProfileSummary[] | { error: string }>('/api/profiles'),
      fetchJson<NotificationChannelSummary[] | { error: string }>('/api/notification-channels'),
      fetchJson<ReviewCyclesResponse>('/api/review-cycles'),
      fetchJson<AgentSkillsResponse>('/api/agent-skills'),
      fetchJson<ProjectMemoriesResponse>(memoryUrl),
    ])

    setData({
      cronJobs: 'jobs' in cronJobs ? cronJobs.jobs : [],
      webhookSubscriptions: 'subscriptions' in webhookSubscriptions ? webhookSubscriptions.subscriptions : [],
      profiles: Array.isArray(profiles) ? profiles : [],
      notificationChannels: Array.isArray(notificationChannels) ? notificationChannels : [],
      reviewCycles: 'cycles' in reviewCycles ? reviewCycles.cycles : [],
      agentSkills: 'skills' in agentSkills ? agentSkills.skills : [],
      projectMemories: 'memories' in projectMemories ? projectMemories.memories : [],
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
      await postJson('/api/notification-channels', {
        name: forms.channelName.trim(),
        type: forms.channelType,
        config: forms.channelType === 'webhook' && forms.channelUrl.trim() ? { url: forms.channelUrl.trim() } : {},
        enabled: true,
      })
      setForms((current) => ({ ...current, channelName: '', channelUrl: '' }))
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

  async function handleImportSkills(files: FileList | null) {
    if (!files || files.length === 0) return
    await withBusy('skill-import', async () => {
      const file = files[0]
      const text = await file.text()
      let skillsJson: unknown
      try {
        skillsJson = JSON.parse(text)
      } catch {
        throw new Error('Invalid JSON file')
      }
      const response = await fetch('/api/agent-skills/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(skillsJson),
      })
      const payload = (await response.json().catch(() => ({}))) as { results?: Array<{ name: string; status: string }>; summary?: { created: number; skipped: number; overwritten: number }; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      const summary = payload.summary
      setNotice(`Import complete: ${summary?.created ?? 0} created, ${summary?.overwritten ?? 0} overwritten, ${summary?.skipped ?? 0} skipped`)
      await loadManagementData()
    })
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

  function validateProfileConfig() {
    const active = data.profiles.find((profile) => profile.isActive)
    setNotice(active ? `Active profile OK: ${active.name}` : 'No active profile configured')
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-6">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-normal">AgentHub 2.0 Management</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Automation, profiles, notifications, reviews, memory, and skills.
            </p>
          </div>
          <Link href="/" className="rounded-md border px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
            Back to AgentHub
          </Link>
        </header>

        {error ? <Banner tone="error">{error}</Banner> : null}
        {notice ? <Banner tone="info">{notice}</Banner> : null}

        <section className="grid gap-2 sm:grid-cols-4">
          <Metric label="Enabled automations" value={enabledCronJobs} total={data.cronJobs.length} />
          <Metric label="Active profiles" value={activeProfiles} total={data.profiles.length} />
          <Metric label="Enabled channels" value={enabledChannels} total={data.notificationChannels.length} />
          <Metric label="Open reviews" value={openReviewCycles} total={data.reviewCycles.length} />
        </section>

        {loading ? (
          <div className="flex h-40 items-center justify-center rounded-lg border">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel icon={<Wrench className="size-4 text-muted-foreground" />} title="Skill editor" description="Create, update, bind, and tune trigger keywords.">
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-accent">
                  <Upload className="size-3.5" />
                  Import Skill
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => void handleImportSkills(e.target.files)}
                    disabled={busy === 'skill-import'}
                  />
                </label>
              </div>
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
              <ItemList
                empty="No skills registered."
                items={data.agentSkills.map((skill) => ({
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

            <Panel icon={<Search className="size-4 text-muted-foreground" />} title="Project memory" description="Search scoped memories and archive stale entries.">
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
                    Validate profile config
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

            <Panel icon={<Bell className="size-4 text-muted-foreground" />} title="Notifications" description="Delivery channels with signature and test-send entrypoints.">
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
                <TextField label="Webhook URL" value={forms.channelUrl} onChange={(value) => updateForm('channelUrl', value)} placeholder="https://example.com/hook" />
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
          </div>
        )}
      </div>
    </main>
  )
}

function Panel({ icon, title, description, children }: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex items-start gap-2">
        <div className="mt-0.5">{icon}</div>
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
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
          <div className="mt-2 flex items-center justify-between gap-2">
            <code className="min-w-0 truncate text-[10px] text-muted-foreground">{item.id}</code>
            <div className="flex shrink-0 gap-1">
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

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function formatTime(value: number | null): string {
  if (!value) return 'not scheduled'
  return new Date(value).toLocaleString()
}

import { desc } from 'drizzle-orm'
import Link from 'next/link'

import { describeTaskEventForAudit, groupTaskEventsByAgentForAudit, groupTaskEventsForAudit } from '@/components/task-event-audit'
import { ConsolePageShell } from '@/components/console-page-shell'
import { db, schema } from '@/db/client'
import type { AgentRow, ConversationRow, DispatchTaskRow, TaskEventRow } from '@/db/schema'
import type { TaskEvent } from '@/shared/types'

export const dynamic = 'force-dynamic'

const TASK_EVENT_TYPES: TaskEvent['type'][] = [
  'task_created',
  'task_assigned',
  'task_started',
  'progress_reported',
  'task_blocked',
  'handoff_requested',
  'handoff_pending_approval',
  'handoff_approved',
  'handoff_rejected',
  'handoff_dispatched',
  'result_submitted',
  'verification_started',
  'task_completed',
  'task_failed',
]

type AuditSearchParams = Record<string, string | string[] | undefined>

interface AuditFilters {
  conversationId: string
  agentId: string
  taskId: string
  eventType: string
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams?: Promise<AuditSearchParams>
}) {
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const filters = readAuditFilters(resolvedSearchParams)
  const [events, conversations, agents, tasks] = await Promise.all([
    db.query.taskEvents.findMany({
      orderBy: [desc(schema.taskEvents.eventOrdinal)],
      limit: 500,
    }),
    db.query.conversations.findMany(),
    db.query.agents.findMany(),
    db.query.dispatchTasks.findMany(),
  ])
  const taskEvents = events.map(normalizeTaskEventRow)

  const conversationById = new Map(conversations.map((conversation) => [conversation.id, conversation]))
  const agentById = new Map(agents.map((agent) => [agent.id, agent]))
  const taskByRowId = new Map(tasks.map((task) => [task.id, task]))
  const filteredEvents = taskEvents.filter((event) => matchesAuditFilters(event, filters))
  const eventsByConversation = groupBy(filteredEvents, (event) => event.conversationId)
  const orderedConversations = [...eventsByConversation.entries()]
    .map(([conversationId, conversationEvents]) => ({
      conversationId,
      conversation: conversationById.get(conversationId),
      events: [...conversationEvents].sort((a, b) => a.eventOrdinal - b.eventOrdinal) as TaskEvent[],
      latestOrdinal: Math.max(...conversationEvents.map((event) => event.eventOrdinal)),
    }))
    .sort((a, b) => b.latestOrdinal - a.latestOrdinal)

  const totalTasks = new Set(filteredEvents.map((event) => event.dispatchTaskRowId)).size
  const totalAgents = new Set(filteredEvents.map((event) => event.agentId).filter(Boolean)).size
  const conversationOptions = buildConversationOptions(taskEvents, conversationById)
  const agentOptions = buildAgentOptions(taskEvents, agentById)

  return (
    <main className="h-screen overflow-y-auto bg-[radial-gradient(circle_at_top_left,rgba(51,112,255,0.09),transparent_26%),radial-gradient(circle_at_top_right,rgba(15,23,42,0.06),transparent_24%),linear-gradient(180deg,rgba(248,250,252,0.9),rgba(241,245,249,0.88))]">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8 2xl:max-w-[1920px]">
        <ConsolePageShell
          eyebrow="Evidence console"
          title="Task Event Audit"
          description="Operator audit view grouped by conversation, agent, and task. 这里更像 evidence console，而不是通用日志页。"
          metrics={[
            { label: 'Conversations', value: String(orderedConversations.length), detail: 'grouped by conversation' },
            { label: 'Tasks', value: String(totalTasks), detail: 'unique task footprint' },
            { label: 'Agents', value: String(totalAgents), detail: 'active participants' },
            { label: 'Events', value: String(filteredEvents.length), detail: 'latest event window' },
          ]}
          actions={[
            { href: '/', label: 'Back to AgentHub' },
            { href: '/management', label: 'Management' },
            { href: '/management/paac', label: 'PAAC control' },
            { href: '/docs/paac-gap-registry.md', label: 'Gap registry' },
          ]}
          jumpLinks={[
            { href: '#audit-filters', label: 'Filters' },
            { href: '#audit-timeline', label: 'Timeline' },
            { href: '#audit-conversation-groups', label: 'Conversation groups' },
          ]}
          chips={['latest 500 events', 'grouped by conversation', 'evidence-first']}
          note="Use filters to narrow by conversation, agent, task, or event type. The current route keeps the evidence trail visible while you scan."
        >
          <div id="audit-filters" className="surface-panel-strong rounded-[28px] p-4 shadow-sm">
            <AuditFilterForm
              filters={filters}
              conversationOptions={conversationOptions}
              agentOptions={agentOptions}
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Showing {filteredEvents.length} matching events across {orderedConversations.length} conversation{orderedConversations.length === 1 ? '' : 's'}.
            </p>
          </div>
        </ConsolePageShell>

        <section id="audit-timeline" className="grid gap-4">
          <div id="audit-conversation-groups" className="sr-only" aria-hidden="true" />
          {orderedConversations.length === 0 ? (
            <section className="surface-panel-strong rounded-[28px] px-5 py-12 text-center text-sm text-muted-foreground shadow-sm">
              No task events match the current filters. Clear the filters or open the gap registry to widen the evidence set.
            </section>
          ) : (
            orderedConversations.map(({ conversationId, conversation, events: conversationEvents }) => (
              <ConversationAudit
                key={conversationId}
                id={`audit-group-${conversationId}`}
                conversationId={conversationId}
                conversation={conversation}
                events={conversationEvents}
                agentById={agentById}
                taskByRowId={taskByRowId}
              />
            ))
          )}
        </section>
      </div>
    </main>
  )
}

function AuditFilterForm({
  filters,
  conversationOptions,
  agentOptions,
}: {
  filters: AuditFilters
  conversationOptions: Array<{ id: string; label: string }>
  agentOptions: Array<{ id: string; label: string }>
}) {
  return (
    <form method="get" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.4fr)_minmax(160px,1fr)_minmax(160px,1fr)_minmax(150px,0.8fr)_auto]">
      <label className="grid gap-1 text-xs font-medium text-foreground/80">
        Conversation
        <select name="conversationId" defaultValue={filters.conversationId} className="control-field h-10 rounded-full px-3 text-sm font-normal shadow-sm">
          <option value="">All conversations</option>
          {conversationOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-foreground/80">
        Agent
        <select name="agentId" defaultValue={filters.agentId} className="control-field h-10 rounded-full px-3 text-sm font-normal shadow-sm">
          <option value="">All agents</option>
          {agentOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-foreground/80">
        Event type
        <select name="eventType" defaultValue={filters.eventType} className="control-field h-10 rounded-full px-3 text-sm font-normal shadow-sm">
          <option value="">All event types</option>
          {TASK_EVENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-foreground/80">
        Task id
        <input
          name="taskId"
          defaultValue={filters.taskId}
          placeholder="task id or row id"
          className="control-field h-10 rounded-full px-3 text-sm font-normal shadow-sm"
        />
      </label>
      <div className="flex items-end gap-2">
        <button type="submit" className="h-10 rounded-full border border-primary/30 bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:brightness-105">
          Apply
        </button>
        <Link href="/audit" className="surface-panel-soft inline-flex h-10 items-center rounded-full px-4 text-sm text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-primary/5 hover:text-foreground">
          Clear
        </Link>
      </div>
    </form>
  )
}

function ConversationAudit({
  id,
  conversationId,
  conversation,
  events,
  agentById,
  taskByRowId,
}: {
  id: string
  conversationId: string
  conversation?: ConversationRow
  events: TaskEvent[]
  agentById: Map<string, AgentRow>
  taskByRowId: Map<string, DispatchTaskRow>
}) {
  const byAgent = groupTaskEventsByAgentForAudit(events)
  const byTask = groupTaskEventsForAudit(events)
  const latest = events[events.length - 1]

  return (
    <section id={id} className="surface-panel-strong overflow-hidden rounded-[32px] shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 bg-background/55 px-4 py-3 backdrop-blur">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold">{conversation?.title ?? conversationId}</h2>
            <span className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">
              {events.length} events
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">{conversationId}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="surface-panel-soft rounded-full px-2 py-1 shadow-sm">{events.length} events</span>
          <span className="surface-panel-soft rounded-full px-2 py-1 shadow-sm">latest #{latest.eventOrdinal}</span>
          <span>{formatTime(latest.createdAt)}</span>
        </div>
      </summary>

      <div className="grid gap-0 xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="border-b border-border/60 bg-muted/10 p-3 xl:border-b-0 xl:border-r">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium">Agents</h3>
            <span className="text-[11px] text-muted-foreground">{byAgent.length} active</span>
          </div>
          {byAgent.length === 0 ? (
            <div className="surface-panel-soft rounded-[20px] px-3 py-3 text-xs text-muted-foreground shadow-sm">
              No agent-scoped events.
            </div>
          ) : (
            byAgent.map((group) => {
              const agent = agentById.get(group.agentId)
              const audit = describeTaskEventForAudit(group.latestEvent)
              return (
                <div key={group.agentId} className={`mb-2 surface-panel-soft rounded-[22px] px-3 py-2.5 text-xs shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${toneBorderClass(audit.tone)}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{agent?.name ?? group.agentId}</span>
                    <ToneBadge tone={audit.tone} label={audit.title} />
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {group.taskIds.length} task{group.taskIds.length === 1 ? '' : 's'} · {group.eventCount} events
                  </p>
                </div>
              )
            })
          )}
        </aside>

        <section className="space-y-3 p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium">Task timeline</h3>
            <span className="text-[11px] text-muted-foreground">{byTask.length} tasks</span>
          </div>
          {byTask.map((group) => {
            const task = taskByRowId.get(group.dispatchTaskRowId)
            const agent = group.agentId ? agentById.get(group.agentId) : null
            const latestEvent = group.events[group.events.length - 1]
            const latestAudit = describeTaskEventForAudit(latestEvent)
            return (
              <div key={group.dispatchTaskRowId} className={`overflow-hidden surface-panel rounded-[28px] ${toneBorderClass(latestAudit.tone)}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-background/55 px-3 py-2.5 backdrop-blur">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="truncate text-sm font-medium">{group.taskId}</div>
                      <ToneBadge tone={latestAudit.tone} label={latestAudit.title} />
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                      <span>{agent?.name ?? group.agentId ?? 'unassigned'}</span>
                      <span>{task?.currentState ?? 'unknown state'}</span>
                      <span>latest #{latestEvent.eventOrdinal}</span>
                    </div>
                  </div>
                  <code className="max-w-[260px] truncate rounded-full border border-border/60 bg-background/85 px-2 py-0.5 text-[10px] text-muted-foreground shadow-sm">
                    {group.dispatchTaskRowId}
                  </code>
                </div>
                <div className="divide-y">
                  {group.events.map((event) => {
                    const audit = describeTaskEventForAudit(event)
                    return (
                      <div key={event.id} className="grid gap-2 px-3 py-2.5 text-xs md:grid-cols-[160px_minmax(0,1fr)]">
                        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                          <span className={`size-2 rounded-full ${toneDotClass(audit.tone)}`} />
                          <span>#{event.eventOrdinal} · {formatTime(event.createdAt)}</span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="font-medium">{audit.title}</div>
                            {audit.metadata.slice(2, 4).map((item) => (
                              <span key={`${event.id}-${item.label}`} className="rounded-full border border-border/60 bg-background/80 px-1.5 py-0.5 text-[10px] text-muted-foreground shadow-sm">
                                {item.label}: {item.value}
                              </span>
                            ))}
                          </div>
                          {audit.summary ? (
                            <p className="mt-0.5 line-clamp-2 leading-5 text-muted-foreground">{audit.summary}</p>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </section>
      </div>
    </details>
  )
}

function ToneBadge({ tone, label }: { tone: ReturnType<typeof describeTaskEventForAudit>['tone']; label: string }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${toneBadgeClass(tone)}`}>
      {label}
    </span>
  )
}

function toneBorderClass(tone: ReturnType<typeof describeTaskEventForAudit>['tone']): string {
  switch (tone) {
    case 'success':
      return 'border-l-4 border-l-emerald-500'
    case 'danger':
      return 'border-l-4 border-l-red-500'
    case 'warning':
      return 'border-l-4 border-l-amber-500'
    case 'info':
      return 'border-l-4 border-l-sky-500'
    default:
      return 'border-l-4 border-l-border'
  }
}

function toneBadgeClass(tone: ReturnType<typeof describeTaskEventForAudit>['tone']): string {
  switch (tone) {
    case 'success':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    case 'danger':
      return 'border-red-200 bg-red-50 text-red-700'
    case 'warning':
      return 'border-amber-200 bg-amber-50 text-amber-700'
    case 'info':
      return 'border-sky-200 bg-sky-50 text-sky-700'
    default:
      return 'border-border bg-muted text-muted-foreground'
  }
}

function toneDotClass(tone: ReturnType<typeof describeTaskEventForAudit>['tone']): string {
  switch (tone) {
    case 'success':
      return 'bg-emerald-500'
    case 'danger':
      return 'bg-red-500'
    case 'warning':
      return 'bg-amber-500'
    case 'info':
      return 'bg-sky-500'
    default:
      return 'bg-muted-foreground/40'
  }
}

function groupBy<T>(items: T[], readKey: (item: T) => string): Map<string, T[]> {
  const result = new Map<string, T[]>()
  for (const item of items) {
    const key = readKey(item)
    const existing = result.get(key)
    if (existing) existing.push(item)
    else result.set(key, [item])
  }
  return result
}

function readAuditFilters(searchParams: AuditSearchParams): AuditFilters {
  return {
    conversationId: readSearchParam(searchParams.conversationId),
    agentId: readSearchParam(searchParams.agentId),
    taskId: readSearchParam(searchParams.taskId),
    eventType: readSearchParam(searchParams.eventType),
  }
}

function readSearchParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '')
}

function normalizeTaskEventRow(row: TaskEventRow): TaskEvent {
  const { agentId, ...rest } = row
  return {
    ...rest,
    ...(agentId ? { agentId } : {}),
  } as TaskEvent
}

function matchesAuditFilters(event: TaskEvent, filters: AuditFilters): boolean {
  if (filters.conversationId && event.conversationId !== filters.conversationId) return false
  if (filters.agentId && event.agentId !== filters.agentId) return false
  if (filters.taskId && event.taskId !== filters.taskId && event.dispatchTaskRowId !== filters.taskId) return false
  if (filters.eventType && event.type !== filters.eventType) return false
  return true
}

function buildConversationOptions(
  events: TaskEvent[],
  conversationById: Map<string, ConversationRow>,
): Array<{ id: string; label: string }> {
  return [...new Set(events.map((event) => event.conversationId))]
    .map((id) => ({ id, label: conversationById.get(id)?.title ?? id }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

function buildAgentOptions(
  events: TaskEvent[],
  agentById: Map<string, AgentRow>,
): Array<{ id: string; label: string }> {
  return [...new Set(events.map((event) => event.agentId).filter((agentId): agentId is string => Boolean(agentId)))]
    .map((id) => ({ id, label: agentById.get(id)?.name ?? id }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

function formatTime(value: number): string {
  return new Date(value).toLocaleString()
}

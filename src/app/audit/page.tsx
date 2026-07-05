import { desc } from 'drizzle-orm'
import Link from 'next/link'

import { describeTaskEventForAudit, groupTaskEventsByAgentForAudit, groupTaskEventsForAudit } from '@/components/task-event-audit'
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
    <main className="h-screen overflow-y-auto bg-muted/20">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <header className="sticky top-0 z-10 rounded-xl border bg-background/95 p-4 shadow-sm backdrop-blur sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-normal">Task Event Audit</h1>
                <span className="rounded-full border bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                  latest {taskEvents.length} events
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Operator audit view grouped by conversation, agent, and task.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-end">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Metric label="Conversations" value={orderedConversations.length} />
                <Metric label="Tasks" value={totalTasks} />
                <Metric label="Agents" value={totalAgents} />
                <Metric label="Events" value={filteredEvents.length} />
              </div>
              <Link
                href="/"
                className="inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground sm:shrink-0"
              >
                Back to AgentHub
              </Link>
            </div>
          </div>
          <div className="mt-3">
            <AuditFilterForm
              filters={filters}
              conversationOptions={conversationOptions}
              agentOptions={agentOptions}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Showing {filteredEvents.length} matching events across {orderedConversations.length} conversation{orderedConversations.length === 1 ? '' : 's'}.
          </p>
        </header>

        {orderedConversations.length === 0 ? (
          <section className="rounded-lg border bg-background px-4 py-10 text-center text-sm text-muted-foreground">
            No task events match the current filters.
          </section>
        ) : (
          orderedConversations.map(({ conversationId, conversation, events: conversationEvents }) => (
            <ConversationAudit
              key={conversationId}
              conversationId={conversationId}
              conversation={conversation}
              events={conversationEvents}
              agentById={agentById}
              taskByRowId={taskByRowId}
            />
          ))
        )}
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
    <form method="get" className="grid gap-2 rounded-lg border bg-card/70 p-3 md:grid-cols-2 xl:grid-cols-[minmax(220px,1.4fr)_minmax(160px,1fr)_minmax(160px,1fr)_minmax(150px,0.8fr)_auto]">
      <label className="grid gap-1 text-xs font-medium">
        Conversation
        <select name="conversationId" defaultValue={filters.conversationId} className="h-8 rounded-md border bg-background px-2 text-sm font-normal">
          <option value="">All conversations</option>
          {conversationOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium">
        Agent
        <select name="agentId" defaultValue={filters.agentId} className="h-8 rounded-md border bg-background px-2 text-sm font-normal">
          <option value="">All agents</option>
          {agentOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium">
        Event type
        <select name="eventType" defaultValue={filters.eventType} className="h-8 rounded-md border bg-background px-2 text-sm font-normal">
          <option value="">All event types</option>
          {TASK_EVENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-medium">
        Task id
        <input
          name="taskId"
          defaultValue={filters.taskId}
          placeholder="task id or row id"
          className="h-8 rounded-md border bg-background px-2 text-sm font-normal"
        />
      </label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <button type="submit" className="h-8 rounded-md border bg-primary px-3 text-sm font-medium text-primary-foreground">
          Apply
        </button>
        <Link href="/audit" className="inline-flex h-8 items-center justify-center rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
          Clear
        </Link>
      </div>
    </form>
  )
}

function ConversationAudit({
  conversationId,
  conversation,
  events,
  agentById,
  taskByRowId,
}: {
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
    <details className="group overflow-hidden rounded-xl border bg-background shadow-sm">
      <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3 border-b bg-muted/30 px-4 py-3 outline-none transition hover:bg-muted/40 group-open:border-b">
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
          <span className="rounded-full border bg-background px-2 py-1">latest #{latest.eventOrdinal}</span>
          <span>{formatTime(latest.createdAt)}</span>
        </div>
        </summary>

      <div className="grid gap-0 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="border-b bg-muted/10 p-3 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium">Agents</h3>
            <span className="text-[11px] text-muted-foreground">{byAgent.length} active</span>
          </div>
          {byAgent.length === 0 ? (
            <div className="rounded-md border px-3 py-3 text-xs text-muted-foreground">
              No agent-scoped events.
            </div>
          ) : (
            byAgent.map((group) => {
              const agent = agentById.get(group.agentId)
              const audit = describeTaskEventForAudit(group.latestEvent)
              return (
                <div key={group.agentId} className={`mb-2 rounded-md border bg-background px-3 py-2 text-xs ${toneBorderClass(audit.tone)}`}>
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

        <section className="space-y-3 p-3">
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
              <div key={group.dispatchTaskRowId} className={`overflow-hidden rounded-lg border bg-card ${toneBorderClass(latestAudit.tone)}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/20 px-3 py-2">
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
                  <code className="max-w-[260px] truncate rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {group.dispatchTaskRowId}
                  </code>
                </div>
                <div className="divide-y">
                  {group.events.map((event) => {
                    const audit = describeTaskEventForAudit(event)
                    return (
                      <div key={event.id} className="grid gap-2 px-3 py-2 text-xs md:grid-cols-[150px_minmax(0,1fr)]">
                        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                          <span className={`size-2 rounded-full ${toneDotClass(audit.tone)}`} />
                          <span>#{event.eventOrdinal} · {formatTime(event.createdAt)}</span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="font-medium">{audit.title}</div>
                            {audit.metadata.slice(2, 4).map((item) => (
                              <span key={`${event.id}-${item.label}`} className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {item.label}: {item.value}
                              </span>
                            ))}
                          </div>
                          {audit.summary ? (
                            <p className="mt-0.5 line-clamp-2 text-muted-foreground">{audit.summary}</p>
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

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-[84px] rounded-md border bg-card px-2.5 py-1.5">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold leading-tight tabular-nums">{value}</div>
    </div>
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

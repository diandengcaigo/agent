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
    <main className="min-h-screen bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-6">
        <header className="flex flex-col gap-2 border-b pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-normal">Task Event Audit</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Standalone operator view grouped by conversation, agent, and task.
              </p>
            </div>
            <Link
              href="/"
              className="rounded-md border px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Back to AgentHub
            </Link>
          </div>
          <AuditFilterForm
            filters={filters}
            conversationOptions={conversationOptions}
            agentOptions={agentOptions}
          />
          <div className="grid gap-2 sm:grid-cols-4">
            <Metric label="Conversations" value={orderedConversations.length} />
            <Metric label="Tasks" value={totalTasks} />
            <Metric label="Agents" value={totalAgents} />
            <Metric label="Events" value={filteredEvents.length} />
          </div>
          <p className="text-xs text-muted-foreground">
            Showing {filteredEvents.length} of the latest {taskEvents.length} recorded events.
          </p>
        </header>

        {orderedConversations.length === 0 ? (
          <section className="rounded-lg border px-4 py-10 text-center text-sm text-muted-foreground">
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
    <form method="get" className="grid gap-3 rounded-md border bg-card p-3 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
      <label className="grid gap-1 text-xs font-medium">
        Conversation
        <select name="conversationId" defaultValue={filters.conversationId} className="h-9 rounded-md border bg-background px-2 text-sm font-normal">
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
        <select name="agentId" defaultValue={filters.agentId} className="h-9 rounded-md border bg-background px-2 text-sm font-normal">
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
        <select name="eventType" defaultValue={filters.eventType} className="h-9 rounded-md border bg-background px-2 text-sm font-normal">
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
          className="h-9 rounded-md border bg-background px-2 text-sm font-normal"
        />
      </label>
      <div className="flex items-end gap-2">
        <button type="submit" className="h-9 rounded-md border bg-primary px-3 text-sm font-medium text-primary-foreground">
          Apply
        </button>
        <Link href="/audit" className="inline-flex h-9 items-center rounded-md border px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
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
    <section className="space-y-4 border-b pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{conversation?.title ?? conversationId}</h2>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{conversationId}</p>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <div>{events.length} events</div>
          <div>latest #{latest.eventOrdinal} · {formatTime(latest.createdAt)}</div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section className="space-y-2">
          <h3 className="text-sm font-medium">Agents</h3>
          {byAgent.length === 0 ? (
            <div className="rounded-md border px-3 py-3 text-xs text-muted-foreground">
              No agent-scoped events.
            </div>
          ) : (
            byAgent.map((group) => {
              const agent = agentById.get(group.agentId)
              const audit = describeTaskEventForAudit(group.latestEvent)
              return (
                <div key={group.agentId} className="rounded-md border bg-card px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{agent?.name ?? group.agentId}</span>
                    <span className="text-[10px] text-muted-foreground">{group.eventCount} events</span>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {group.taskIds.length} tasks · latest {audit.title}
                  </p>
                </div>
              )
            })
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-medium">Tasks</h3>
          {byTask.map((group) => {
            const task = taskByRowId.get(group.dispatchTaskRowId)
            const agent = group.agentId ? agentById.get(group.agentId) : null
            const latestEvent = group.events[group.events.length - 1]
            return (
              <div key={group.dispatchTaskRowId} className="rounded-lg border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{group.taskId}</div>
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
                      <div key={event.id} className="grid gap-1 px-3 py-2 text-xs md:grid-cols-[150px_minmax(0,1fr)]">
                        <div className="font-mono text-[11px] text-muted-foreground">
                          #{event.eventOrdinal} · {formatTime(event.createdAt)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium">{audit.title}</div>
                          {audit.summary ? (
                            <p className="mt-0.5 truncate text-muted-foreground">{audit.summary}</p>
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
    </section>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border bg-card px-3 py-2">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
    </div>
  )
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

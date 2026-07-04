import { sql } from 'drizzle-orm'

import { db, schema } from '@/db/client'

export type CapacityHarnessStatus = 'pass' | 'warn' | 'fail' | 'n/a'

export interface CapacityHarnessMetric {
  id: string
  title: string
  target: string
  status: CapacityHarnessStatus
  current: string
  evidence: string[]
  value: number
  softLimit: number
  hardLimit: number
}

export interface CapacityHarnessScenario {
  id: string
  title: string
  description: string
  expectedShape: string
}

export interface CapacityHarnessSummary {
  totalRecords: number
  loadScore: number
  metrics: CapacityHarnessMetric[]
  scenarios: CapacityHarnessScenario[]
  evidence: string[]
}

export interface CapacitySnapshot {
  conversations: number
  messages: number
  agentRuns: number
  projects: number
  projectTasks: number
  projectEvents: number
  attachments: number
  maxMessagesPerConversation: number
  maxAgentRunsPerConversation: number
  maxTasksPerProject: number
  maxProjectEventsPerProject: number
  maxAttachmentsPerConversation: number
}

export async function getCapacityHarnessSummary(): Promise<CapacityHarnessSummary> {
  const snapshot = await readCapacitySnapshot()
  return summarizeCapacityHarness(snapshot)
}

export function summarizeCapacityHarness(snapshot: CapacitySnapshot): CapacityHarnessSummary {
  const metrics: CapacityHarnessMetric[] = [
    buildMetric('conversation-volume', 'Conversation volume', 'Keep conversation count under the local soft ceiling', snapshot.conversations, 150, 500, ['conversation count']),
    buildMetric('message-volume', 'Message volume', 'Keep message count under the local soft ceiling', snapshot.messages, 5_000, 20_000, ['message count']),
    buildMetric('agent-run-volume', 'Agent run volume', 'Keep agent run count under the local soft ceiling', snapshot.agentRuns, 1_000, 4_000, ['agent run count']),
    buildMetric('project-volume', 'Project volume', 'Keep project count under the local soft ceiling', snapshot.projects, 50, 200, ['project count']),
    buildMetric('project-task-density', 'Project task density', 'Keep the busiest project under the task ceiling', snapshot.maxTasksPerProject, 100, 300, ['max tasks per project']),
    buildMetric('project-event-density', 'Project event density', 'Keep the busiest project under the event ceiling', snapshot.maxProjectEventsPerProject, 250, 1_000, ['max project events per project']),
    buildMetric('message-density', 'Message density', 'Keep the busiest conversation under the message ceiling', snapshot.maxMessagesPerConversation, 500, 2_000, ['max messages per conversation']),
    buildMetric('attachment-density', 'Attachment density', 'Keep the busiest conversation under the attachment ceiling', snapshot.maxAttachmentsPerConversation, 50, 200, ['max attachments per conversation']),
    buildMetric('agent-run-density', 'Run density', 'Keep the busiest conversation under the run ceiling', snapshot.maxAgentRunsPerConversation, 50, 200, ['max runs per conversation']),
  ]

  const totalRecords =
    snapshot.conversations +
    snapshot.messages +
    snapshot.agentRuns +
    snapshot.projects +
    snapshot.projectTasks +
    snapshot.projectEvents +
    snapshot.attachments

  const loadScore = Math.round(
    Math.max(...metrics.map((metric) => Math.min(metric.value / metric.hardLimit, 1))) * 100,
  )

  return {
    totalRecords,
    loadScore,
    metrics,
    scenarios: [
      {
        id: 'conversation-burst',
        title: 'Conversation burst',
        description: 'Create many conversations and keep the busiest thread under the message ceiling.',
        expectedShape: 'message-heavy but single-threaded load stays within soft limits.',
      },
      {
        id: 'project-fanout',
        title: 'Project fanout',
        description: 'Create a project with many tasks and events to exercise scheduler and audit paths.',
        expectedShape: 'task/event fanout should remain below the project density hard limit.',
      },
      {
        id: 'agent-run-burst',
        title: 'Agent run burst',
        description: 'Flood the runner with many concurrent runs and verify queue pressure stays bounded.',
        expectedShape: 'agent run count should remain in the warn zone before fail zone.',
      },
      {
        id: 'attachment-pressure',
        title: 'Attachment pressure',
        description: 'Attach many files to one conversation to measure workspace and artifact pressure.',
        expectedShape: 'attachment density stays within the local soft ceiling.',
      },
    ],
    evidence: [
      'src/db/schema.ts',
      'src/server/capacity-harness.ts',
      'src/server/observability-summary.ts',
      'src/app/api/usage/summary/route.ts',
    ],
  }
}

function buildMetric(
  id: string,
  title: string,
  target: string,
  value: number,
  softLimit: number,
  hardLimit: number,
  evidence: string[],
): CapacityHarnessMetric {
  return {
    id,
    title,
    target,
    value,
    softLimit,
    hardLimit,
    status: value <= softLimit ? 'pass' : value <= hardLimit ? 'warn' : 'fail',
    current: `${value.toLocaleString()} / ${hardLimit.toLocaleString()} hard limit`,
    evidence,
  }
}

async function readCapacitySnapshot(): Promise<CapacitySnapshot> {
  const [
    conversations,
    messages,
    agentRuns,
    projects,
    projectTasks,
    projectEvents,
    attachments,
    messageRows,
    agentRunRows,
    taskRows,
    projectEventRows,
    attachmentRows,
  ] = await Promise.all([
    countRows(schema.conversations),
    countRows(schema.messages),
    countRows(schema.agentRuns),
    countRows(schema.projects),
    countRows(schema.projectTasks),
    countRows(schema.projectEvents),
    countRows(schema.attachments),
    db.query.messages.findMany({ columns: { conversationId: true } }),
    db.query.agentRuns.findMany({ columns: { conversationId: true } }),
    db.query.projectTasks.findMany({ columns: { projectId: true } }),
    db.query.projectEvents.findMany({ columns: { projectId: true } }),
    db.query.attachments.findMany({ columns: { conversationId: true } }),
  ])

  return {
    conversations,
    messages,
    agentRuns,
    projects,
    projectTasks,
    projectEvents,
    attachments,
    maxMessagesPerConversation: maxGroupCount(messageRows, 'conversationId'),
    maxAgentRunsPerConversation: maxGroupCount(agentRunRows, 'conversationId'),
    maxTasksPerProject: maxGroupCount(taskRows, 'projectId'),
    maxProjectEventsPerProject: maxGroupCount(projectEventRows, 'projectId'),
    maxAttachmentsPerConversation: maxGroupCount(attachmentRows, 'conversationId'),
  }
}

async function countRows(
  table:
    | typeof schema.conversations
    | typeof schema.messages
    | typeof schema.agentRuns
    | typeof schema.projects
    | typeof schema.projectTasks
    | typeof schema.projectEvents
    | typeof schema.attachments,
): Promise<number> {
  const rows = await db.select({ count: sql<number>`count(*)` }).from(table)
  return rows[0]?.count ?? 0
}

function maxGroupCount<T extends Record<string, string | null | undefined>>(
  rows: T[],
  key: keyof T,
): number {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const value = row[key]
    if (!value) continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  let max = 0
  for (const value of counts.values()) {
    if (value > max) max = value
  }
  return max
}

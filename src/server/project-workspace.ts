import { and, desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type {
  AgentRunRow,
  ArtifactProvenanceRow,
  ArtifactRow,
  ConversationRow,
  ProjectApprovalRow,
  ProjectEventRow,
  ProjectRow,
  ProjectTaskRow,
} from '@/db/schema'

export interface ProjectWorkspaceListItem {
  project: ProjectRow
  conversationTitle: string | null
  taskCount: number
  readyTaskCount: number
  blockedTaskCount: number
  runningTaskCount: number
  pendingApprovalCount: number
  eventCount: number
  latestEventAt: number | null
  artifactCount: number
}

export interface ProjectWorkspaceHeader {
  project: ProjectRow
  conversation: ConversationRow | null
  taskCount: number
  readyTaskCount: number
  blockedTaskCount: number
  runningTaskCount: number
  pendingApprovalCount: number
  eventCount: number
  latestEvent: ProjectEventRow | null
  artifactCount: number
}

export interface ProjectWorkspaceTaskDetailSources {
  events: ProjectEventRow[]
  artifactProvenance: ArtifactProvenanceRow[]
  artifacts: ArtifactRow[]
  run: AgentRunRow | null
}

export async function listProjectWorkspaceItems(): Promise<ProjectWorkspaceListItem[]> {
  const projects = await db.query.projects.findMany({
    orderBy: [desc(schema.projects.updatedAt)],
  })
  if (projects.length === 0) return []

  const projectIds = projects.map((project) => project.id)
  const conversations = await db.query.conversations.findMany({
    where: inArray(schema.conversations.projectId, projectIds),
  })
  const tasks = await db.query.projectTasks.findMany({
    where: inArray(schema.projectTasks.projectId, projectIds),
  })
  const approvals = await db.query.projectApprovals.findMany({
    where: inArray(schema.projectApprovals.projectId, projectIds),
  })
  const events = await db.query.projectEvents.findMany({
    where: inArray(schema.projectEvents.projectId, projectIds),
    orderBy: [desc(schema.projectEvents.eventOrdinal)],
  })

  const artifactCounts = await countArtifactsByConversationId(
    conversations.map((conversation) => conversation.id),
  )

  const conversationTitleByProjectId = new Map(
    conversations.map((conversation) => [conversation.projectId ?? '', conversation.title]),
  )

  return projects.map((project) => {
    const projectTasks = tasks.filter((task) => task.projectId === project.id)
    const projectApprovals = approvals.filter((approval) => approval.projectId === project.id)
    const projectEvents = events.filter((event) => event.projectId === project.id)
    const conversation = conversations.find((row) => row.projectId === project.id)
    return {
      project,
      conversationTitle: conversationTitleByProjectId.get(project.id) ?? null,
      taskCount: projectTasks.length,
      readyTaskCount: projectTasks.filter((task) => task.status === 'READY').length,
      blockedTaskCount: projectTasks.filter((task) => task.status === 'WAITING_DEPENDENCY').length,
      runningTaskCount: projectTasks.filter((task) => task.status === 'RUNNING').length,
      pendingApprovalCount: projectApprovals.filter((approval) => approval.status === 'REQUESTED').length,
      eventCount: projectEvents.length,
      latestEventAt: projectEvents[0]?.createdAt ?? null,
      artifactCount: conversation ? (artifactCounts.get(conversation.id) ?? 0) : 0,
    }
  })
}

export async function getProjectWorkspaceHeader(projectId: string): Promise<ProjectWorkspaceHeader | null> {
  const project = await db.query.projects.findFirst({
    where: eq(schema.projects.id, projectId),
  })
  if (!project) return null

  const [conversation, tasks, approvals, events, artifacts] = await Promise.all([
    project.primaryConversationId
      ? db.query.conversations
          .findFirst({
            where: eq(schema.conversations.id, project.primaryConversationId),
          })
          .then((row) => row ?? null)
      : Promise.resolve(null),
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
    }),
    db.query.projectApprovals.findMany({
      where: eq(schema.projectApprovals.projectId, projectId),
    }),
    db.query.projectEvents.findMany({
      where: eq(schema.projectEvents.projectId, projectId),
      orderBy: [desc(schema.projectEvents.eventOrdinal)],
      limit: 1,
    }),
    project.primaryConversationId
      ? db.query.artifacts.findMany({
          where: eq(schema.artifacts.conversationId, project.primaryConversationId),
        })
      : Promise.resolve([] as ArtifactRow[]),
  ])

  return {
    project,
    conversation,
    taskCount: tasks.length,
    readyTaskCount: tasks.filter((task) => task.status === 'READY').length,
    blockedTaskCount: tasks.filter((task) => task.status === 'WAITING_DEPENDENCY').length,
    runningTaskCount: tasks.filter((task) => task.status === 'RUNNING').length,
    pendingApprovalCount: approvals.filter((approval) => approval.status === 'REQUESTED').length,
    eventCount: events.length,
    latestEvent: events[0] ?? null,
    artifactCount: artifacts.length,
  }
}

export async function listProjectWorkspaceTasks(projectId: string): Promise<ProjectTaskRow[]> {
  return db.query.projectTasks.findMany({
    where: eq(schema.projectTasks.projectId, projectId),
    orderBy: [desc(schema.projectTasks.updatedAt)],
  })
}

export async function getProjectWorkspaceTask(projectId: string, taskId: string): Promise<ProjectTaskRow | null> {
  const task = await db.query.projectTasks.findFirst({
    where: eq(schema.projectTasks.id, taskId),
  })
  if (!task || task.projectId !== projectId) return null
  return task
}

export async function getProjectWorkspaceTaskDetailSources(
  projectId: string,
  taskId: string,
): Promise<ProjectWorkspaceTaskDetailSources> {
  const [events, artifactProvenance] = await Promise.all([
    db.query.projectEvents.findMany({
      where: and(eq(schema.projectEvents.projectId, projectId), eq(schema.projectEvents.taskId, taskId)),
      orderBy: [desc(schema.projectEvents.eventOrdinal)],
    }),
    db.query.artifactProvenance.findMany({
      where: and(eq(schema.artifactProvenance.projectId, projectId), eq(schema.artifactProvenance.taskId, taskId)),
      orderBy: [desc(schema.artifactProvenance.createdAt)],
    }),
  ])

  const artifactIds = [...new Set(artifactProvenance.map((row) => row.artifactId))]
  const artifacts =
    artifactIds.length > 0
      ? await db.query.artifacts.findMany({
          where: inArray(schema.artifacts.id, artifactIds),
          orderBy: [desc(schema.artifacts.createdAt)],
        })
      : []

  const runIds = [
    ...new Set([
      ...artifactProvenance.map((row) => row.runId).filter((id): id is string => Boolean(id)),
      ...events.flatMap((event) => extractRunEvidenceIds(event.payload)),
    ]),
  ]
  const run =
    runIds.length > 0
      ? await db.query.agentRuns.findFirst({
          where: inArray(schema.agentRuns.id, runIds),
          orderBy: [desc(schema.agentRuns.startedAt)],
        })
      : null

  return { events, artifactProvenance, artifacts, run: run ?? null }
}

export async function listProjectWorkspaceApprovals(projectId: string): Promise<ProjectApprovalRow[]> {
  return db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [desc(schema.projectApprovals.createdAt)],
  })
}

function extractRunEvidenceIds(payload: Record<string, unknown>): string[] {
  const evidence = payload.evidence
  if (!Array.isArray(evidence)) return []
  return evidence
    .filter(
      (item): item is { kind: 'run'; id: string } =>
        Boolean(item) &&
        typeof item === 'object' &&
        'kind' in item &&
        item.kind === 'run' &&
        'id' in item &&
        typeof item.id === 'string',
    )
    .map((item) => item.id)
}

export async function listProjectWorkspaceEvents(projectId: string): Promise<ProjectEventRow[]> {
  return db.query.projectEvents.findMany({
    where: eq(schema.projectEvents.projectId, projectId),
    orderBy: [desc(schema.projectEvents.eventOrdinal)],
  })
}

export async function listProjectWorkspaceArtifacts(projectId: string): Promise<ArtifactRow[]> {
  const project = await db.query.projects.findFirst({
    where: eq(schema.projects.id, projectId),
  })
  if (!project?.primaryConversationId) return []
  return db.query.artifacts.findMany({
    where: eq(schema.artifacts.conversationId, project.primaryConversationId),
    orderBy: [desc(schema.artifacts.createdAt)],
  })
}

async function countArtifactsByConversationId(conversationIds: string[]): Promise<Map<string, number>> {
  if (conversationIds.length === 0) return new Map()
  const artifacts = await db.query.artifacts.findMany({
    where: inArray(schema.artifacts.conversationId, conversationIds),
  })
  const counts = new Map<string, number>()
  for (const artifact of artifacts) {
    counts.set(artifact.conversationId, (counts.get(artifact.conversationId) ?? 0) + 1)
  }
  return counts
}

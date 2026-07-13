import { desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { getV8FeatureFlags } from '@/config/v8-features'
import { listAuditEvents } from '@/server/audit-service'
import {
  getProjectWorkspaceHeader,
  listProjectWorkspaceArtifacts,
  listProjectWorkspaceItems,
  listProjectWorkspaceTasks,
  listProjectWorkspaceEvents,
} from '@/server/project-workspace'
import { listProjectRecoveryHistory, getProjectRecoverySnapshot } from '@/server/project-recovery-service'
import type { AuditEventRow } from '@/db/schema'

import type {
  WorkspaceFeatureFlags,
  WorkspaceModelInput,
  WorkspaceProjectContext,
  WorkspaceRole,
  WorkspaceTimelineEntry,
  WorkspaceViewModel,
  WorkspaceTaskSummary,
  WorkspaceApprovalSummary,
  WorkspaceArtifactSummary,
} from './workspace-types'

export function isWorkspaceEnabled(): boolean {
  return getV8FeatureFlags().workspaceEnabled
}

export function getWorkspaceFeatureFlags(): WorkspaceFeatureFlags {
  const flags = getV8FeatureFlags()
  return {
    enabled: flags.workspaceEnabled,
    approvals: flags.workspaceApprovals,
    artifacts: flags.workspaceArtifacts,
    recovery: flags.workspaceRecovery,
    timeline: flags.workspaceTimeline,
  }
}

export async function getWorkspaceViewModel(input: {
  organizationId?: string
  projectId?: string | null
  role?: WorkspaceRole
}): Promise<WorkspaceViewModel> {
  const featureFlags = getWorkspaceFeatureFlags()
  const role = input.role ?? 'member'
  const allProjects = await listProjectWorkspaceItems()
  const organizationId = resolveWorkspaceOrganizationId(input.organizationId, input.projectId, allProjects)
  const orgProjects = allProjects.filter((item) => item.project.ownerId === organizationId)
  const selectedProjectId = resolveSelectedProjectId(input.projectId, orgProjects)
  const selectedProject = selectedProjectId ? await loadProjectContext(selectedProjectId, organizationId) : null
  const tasks = selectedProjectId ? await loadWorkspaceTasks(selectedProjectId) : []
  const approvals = selectedProjectId ? await loadWorkspaceApprovals(selectedProjectId) : []
  const artifacts = selectedProjectId ? await loadWorkspaceArtifacts(selectedProjectId) : []
  const recovery = selectedProjectId
    ? await loadRecoveryState(selectedProjectId)
    : buildEmptyRecoveryState()
  const timeline = selectedProjectId ? await loadTimeline(selectedProjectId) : []

  return buildWorkspaceViewModel({
    organizationId,
    role,
    featureFlags,
    projectOptions: orgProjects.map((item) => ({
      id: item.project.id,
      name: item.project.name,
      status: item.project.status,
      version: item.project.version,
    })),
    selectedProject,
    tasks,
    approvals,
    artifacts,
    recovery,
    timeline,
  })
}

export function buildWorkspaceViewModel(input: WorkspaceModelInput): WorkspaceViewModel {
  const summary = {
    projectCount: input.projectOptions.length,
    taskCount: input.tasks.length,
    approvalCount: input.approvals.length,
    artifactCount: input.artifacts.length,
    checkpointCount: input.recovery.checkpoints.length,
    decisionCount: input.recovery.decisions.length,
  }

  return {
    organizationId: input.organizationId,
    role: input.role,
    featureFlags: input.featureFlags,
    projectOptions: input.projectOptions,
    selectedProjectId: input.selectedProject?.project.id ?? null,
    projectContext: input.selectedProject,
    summary,
    tasks: input.tasks,
    approvals: input.approvals,
    artifacts: input.artifacts,
    recovery: input.recovery,
    timeline: input.timeline,
    permissions: {
      canReview: input.role !== 'viewer',
      canRecover: input.role === 'admin' || input.role === 'owner',
      canInspectArtifacts: true,
    },
  }
}

export function buildWorkspaceTimeline(input: {
  projectId: string
  projectEvents: Array<{ id: string; type: string; actorType: string; actorId: string | null; payload: Record<string, unknown>; createdAt: number }>
  auditEvents: AuditEventRow[]
  checkpoints: Array<{ id: string; label: string; summary: string | null; createdAt: number; createdBy: string }>
  decisions: Array<{ id: string; action: string; status: string; actorId: string; reason: string | null; createdAt: number; payload: Record<string, unknown> }>
}): WorkspaceTimelineEntry[] {
  const entries: WorkspaceTimelineEntry[] = []

  for (const event of input.projectEvents) {
    entries.push({
      id: `project:${event.id}`,
      kind: 'project_event',
      title: event.type,
      detail: describePayload(event.payload),
      at: event.createdAt,
      sourceHref: `/projects/${input.projectId}/audit`,
      tone: event.type.includes('failed') ? 'danger' : event.type.includes('completed') ? 'positive' : 'neutral',
    })
  }

  for (const event of input.auditEvents) {
    const metadata = parseJsonObject(event.metadata)
    entries.push({
      id: `audit:${event.id}`,
      kind: 'audit_event',
      title: `${event.entityType}.${event.action}`,
      detail: describePayload(metadata),
      at: event.createdAt,
      sourceHref: `/projects/${input.projectId}/audit`,
      tone: event.action === 'failed' ? 'danger' : event.action === 'approved' || event.action === 'completed' ? 'positive' : 'neutral',
    })
  }

  for (const checkpoint of input.checkpoints) {
    entries.push({
      id: `checkpoint:${checkpoint.id}`,
      kind: 'checkpoint',
      title: checkpoint.label,
      detail: checkpoint.summary ?? 'Recovery checkpoint captured.',
      at: checkpoint.createdAt,
      sourceHref: `/projects/${input.projectId}/recovery`,
      tone: 'positive',
    })
  }

  for (const decision of input.decisions) {
    entries.push({
      id: `decision:${decision.id}`,
      kind: 'decision',
      title: decision.action,
      detail: decision.reason ?? describePayload(decision.payload),
      at: decision.createdAt,
      sourceHref: `/projects/${input.projectId}/recovery`,
      tone: decision.status === 'failed' ? 'danger' : decision.status === 'applied' ? 'positive' : 'warning',
    })
  }

  return entries.sort((a, b) => b.at - a.at)
}

function resolveWorkspaceOrganizationId(
  organizationId: string | undefined,
  projectId: string | null | undefined,
  projects: Awaited<ReturnType<typeof listProjectWorkspaceItems>>,
): string {
  const explicit = organizationId?.trim()
  if (explicit) return explicit
  if (projectId) {
    const selected = projects.find((item) => item.project.id === projectId)
    if (selected) return selected.project.ownerId
  }
  return projects[0]?.project.ownerId ?? 'local-user'
}

function resolveSelectedProjectId(projectId: string | null | undefined, projects: Awaited<ReturnType<typeof listProjectWorkspaceItems>>): string | null {
  const explicit = projectId?.trim()
  if (explicit && projects.some((item) => item.project.id === explicit)) return explicit
  return projects[0]?.project.id ?? null
}

async function loadProjectContext(projectId: string, organizationId: string): Promise<WorkspaceProjectContext | null> {
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header || header.project.ownerId !== organizationId) return null

  const conversationAgentIds = header.conversation?.agentIds ?? []
  const agentNames = conversationAgentIds.length > 0
    ? (await db.query.agents.findMany({ where: inArray(schema.agents.id, conversationAgentIds) })).map((agent) => agent.name)
    : []

  return {
    project: header.project,
    conversation: header.conversation,
    conversationTitle: header.conversation?.title ?? null,
    conversationAgentIds,
    agentNames,
  }
}

async function loadWorkspaceTasks(projectId: string): Promise<WorkspaceTaskSummary[]> {
  const tasks = await listProjectWorkspaceTasks(projectId)
  const taskIds = tasks.map((task) => task.id)
  const dependencies = taskIds.length > 0
    ? await db.query.projectTaskDependencies.findMany({
        where: inArray(schema.projectTaskDependencies.taskId, taskIds),
      })
    : []
  const dependenciesByTaskId = groupDependencies(dependencies)
  const taskNameById = new Map(tasks.map((task) => [task.id, task.title]))
  const assigneeIds = Array.from(new Set(tasks.map((task) => task.assigneeAgentId).filter((value): value is string => Boolean(value))))
  const agentNames = assigneeIds.length > 0
    ? new Map((await db.query.agents.findMany({ where: inArray(schema.agents.id, assigneeIds) })).map((agent) => [agent.id, agent.name]))
    : new Map<string, string>()

  return tasks.map((task) => {
    const dependencyTaskIds = dependenciesByTaskId.get(task.id) ?? []
    const dependencyTitles = dependencyTaskIds.map((id) => taskNameById.get(id)).filter((value): value is string => Boolean(value))
    return {
      task,
      assigneeName: task.assigneeAgentId ? agentNames.get(task.assigneeAgentId) ?? task.assigneeAgentId : null,
      dependencyTaskIds,
      dependencyTitles,
      blockedBy: task.status === 'WAITING_DEPENDENCY' ? dependencyTitles : [],
      acceptanceCriteriaCount: parseJsonArray(task.acceptanceCriteria).length,
      expectedArtifactsCount: parseJsonArray(task.expectedArtifacts).length,
    }
  })
}

async function loadWorkspaceApprovals(projectId: string): Promise<WorkspaceApprovalSummary[]> {
  const approvals = await db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [desc(schema.projectApprovals.createdAt)],
  })
  const taskIds = approvals.map((approval) => approval.taskId).filter((value): value is string => Boolean(value))
  const taskNames = taskIds.length > 0
    ? new Map((await db.query.projectTasks.findMany({ where: inArray(schema.projectTasks.id, taskIds) })).map((task) => [task.id, task.title]))
    : new Map<string, string>()

  return approvals.map((approval) => ({
    approval,
    taskTitle: approval.taskId ? taskNames.get(approval.taskId) ?? null : null,
    requestSummary: summarizeApprovalRequest(approval.request),
  }))
}

async function loadWorkspaceArtifacts(projectId: string): Promise<WorkspaceArtifactSummary[]> {
  const artifacts = await listProjectWorkspaceArtifacts(projectId)
  return artifacts.map((artifact) => ({
    artifact,
    previewHref: `/api/artifacts/${artifact.id}/preview`,
    reviewHref: `/api/artifacts/${artifact.id}`,
  }))
}

async function loadRecoveryState(projectId: string) {
  const [snapshot, history] = await Promise.all([
    getProjectRecoverySnapshot(projectId),
    listProjectRecoveryHistory(projectId),
  ])

  return {
    generatedAt: snapshot.generatedAt,
    taskCounts: snapshot.taskCounts,
    approvalCounts: snapshot.approvalCounts,
    outboxCounts: snapshot.outboxCounts,
    expiredLeaseTaskIds: snapshot.expiredLeaseTaskIds,
    failedTaskIds: snapshot.failedTaskIds,
    pendingApprovalIds: snapshot.pendingApprovalIds,
    latestEventOrdinal: snapshot.latestEventOrdinal,
    checkpoints: history.checkpoints.map((checkpoint) => ({ checkpoint })),
    decisions: history.decisions.map((decision) => ({
      decision: {
        id: decision.id,
        action: decision.action,
        status: decision.status,
        actorId: decision.actorId,
        reason: decision.reason,
        createdAt: decision.createdAt,
        payloadSummary: describePayload(decision.payload),
      },
    })),
  }
}

function buildEmptyRecoveryState(): WorkspaceViewModel['recovery'] {
  return {
    generatedAt: Date.now(),
    taskCounts: {},
    approvalCounts: {},
    outboxCounts: {},
    expiredLeaseTaskIds: [],
    failedTaskIds: [],
    pendingApprovalIds: [],
    latestEventOrdinal: null,
    checkpoints: [],
    decisions: [],
  }
}

async function loadTimeline(projectId: string): Promise<WorkspaceTimelineEntry[]> {
  const [projectEvents, auditEvents, history] = await Promise.all([
    listProjectWorkspaceEvents(projectId),
    listAuditEvents({ projectId, limit: 30 }),
    listProjectRecoveryHistory(projectId),
  ])

  return buildWorkspaceTimeline({
    projectId,
    projectEvents,
    auditEvents,
    checkpoints: history.checkpoints,
    decisions: history.decisions,
  })
}

function groupDependencies(rows: Array<{ taskId: string; dependsOnTaskId: string }>): Map<string, string[]> {
  const result = new Map<string, string[]>()
  for (const row of rows) {
    const list = result.get(row.taskId) ?? []
    list.push(row.dependsOnTaskId)
    result.set(row.taskId, list)
  }
  return result
}

function parseJsonArray(value: string): unknown[] {
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function parseJsonObject(value: string | null): Record<string, unknown> {
  if (!value) return {}
  try {
    const parsed = JSON.parse(value)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {}
  return {}
}

function describePayload(payload: Record<string, unknown>): string {
  const title = payload.title
  if (typeof title === 'string' && title.trim()) return title.trim()
  const label = payload.label
  if (typeof label === 'string' && label.trim()) return label.trim()
  const summary = payload.summary
  if (typeof summary === 'string' && summary.trim()) return summary.trim()
  const message = payload.message
  if (typeof message === 'string' && message.trim()) return message.trim()
  const status = payload.status
  if (typeof status === 'string' && status.trim()) return status.trim()
  return 'timeline event'
}

function summarizeApprovalRequest(request: Record<string, unknown>): string {
  const action = request.action
  if (typeof action === 'string' && action.trim()) return action.trim()
  const reason = request.reason
  if (typeof reason === 'string' && reason.trim()) return reason.trim()
  return 'approval request'
}

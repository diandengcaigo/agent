import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectRow, WorkspaceRow } from '@/db/schema'

import { AppError } from './app-error'
import { appendProjectEventInTransaction } from './paac-event-service'
import { getWorkspaceForConversation } from './fs-service'
import { getProject } from './project-service'
import { getEffectiveCwd } from './workspace-utils'

export type PaacWorkspaceSource = 'project' | 'conversation' | 'none'

export interface PaacWorkspaceManagerSummary {
  projectId: string
  projectName: string | null
  conversationId: string | null
  projectWorkspaceId: string | null
  resolvedWorkspaceId: string | null
  workspaceSource: PaacWorkspaceSource
  workspacePresent: boolean
  workspaceBound: boolean
  workspaceMode: WorkspaceRow['mode'] | null
  workspacePath: string | null
  status: 'pass' | 'warn'
  current: string
  controls: string[]
  evidence: string[]
}

export interface PaacWorkspaceBindResult {
  project: ProjectRow
  workspace: WorkspaceRow
  summary: PaacWorkspaceManagerSummary
}

export class PaacWorkspaceManagerError extends AppError {}

export async function getPaacWorkspaceManagerSummary(
  projectId: string,
  conversationId?: string | null,
): Promise<PaacWorkspaceManagerSummary> {
  const project = await requireProject(projectId)
  const resolved = await resolveSummaryWorkspace(project, conversationId)
  return buildSummary(project, resolved.workspace, resolved.conversationId, resolved.workspaceSource)
}

export async function bindPaacWorkspaceToProject(
  projectId: string,
  conversationId?: string | null,
): Promise<PaacWorkspaceBindResult> {
  const project = await requireProject(projectId)
  const resolved = await resolveWorkspaceForProject(project, conversationId)
  const workspace = resolved?.workspace
  if (!workspace) {
    throw new PaacWorkspaceManagerError(`Workspace not found for project: ${projectId}`, 'PAAC_WORKSPACE_NOT_FOUND', 404)
  }

  if (project.workspaceId === workspace.id) {
    return {
      project,
      workspace,
      summary: buildSummary(project, workspace, resolved.conversationId, 'project'),
    }
  }

  const now = Date.now()
  const updatedProject = await db.transaction((tx) => {
    tx
      .update(schema.projects)
      .set({
        workspaceId: workspace.id,
        version: project.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.projects.id, projectId))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId,
      type: 'workspace.bound',
      actorType: 'system',
      payload: {
        workspaceId: workspace.id,
        conversationId: resolved.conversationId,
        rootPath: workspace.rootPath,
        mode: workspace.mode,
      },
      idempotencyKey: `workspace.bound:${projectId}:${workspace.id}`,
    })

    return requireProjectInTransaction(tx, projectId)
  })

  return {
    project: updatedProject,
    workspace,
    summary: buildSummary(updatedProject, workspace, resolved.conversationId, 'project'),
  }
}

async function resolveWorkspaceForProject(
  project: ProjectRow,
  conversationId?: string | null,
): Promise<{ conversationId: string; workspace: WorkspaceRow } | null> {
  const bindingConversationId = conversationId?.trim() || project.primaryConversationId
  if (!bindingConversationId) {
    throw new PaacWorkspaceManagerError(
      'Project has no primary conversation to bind a workspace',
      'PAAC_WORKSPACE_INVALID_INPUT',
      400,
    )
  }

  if (conversationId && project.primaryConversationId && conversationId !== project.primaryConversationId) {
    throw new PaacWorkspaceManagerError(
      'Conversation does not match the project primary conversation',
      'PAAC_WORKSPACE_CONFLICT',
      409,
    )
  }

  const conversation = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, bindingConversationId),
  })
  if (!conversation) {
    throw new PaacWorkspaceManagerError(
      `Conversation not found: ${bindingConversationId}`,
      'PAAC_WORKSPACE_NOT_FOUND',
      404,
    )
  }

  const workspace = await getWorkspaceForConversation(bindingConversationId)
  if (!workspace) {
    throw new PaacWorkspaceManagerError(
      `Workspace not found for conversation: ${bindingConversationId}`,
      'PAAC_WORKSPACE_NOT_FOUND',
      404,
    )
  }

  return { conversationId: bindingConversationId, workspace }
}

async function resolveSummaryWorkspace(
  project: ProjectRow,
  conversationId?: string | null,
): Promise<{ conversationId: string | null; workspace: WorkspaceRow | null; workspaceSource: PaacWorkspaceSource }> {
  if (project.workspaceId) {
    const boundWorkspace = await db.query.workspaces.findFirst({
      where: eq(schema.workspaces.id, project.workspaceId),
    })
    if (boundWorkspace) {
      return {
        conversationId: boundWorkspace.conversationId,
        workspace: boundWorkspace,
        workspaceSource: 'project',
      }
    }
  }

  const bindingConversationId = conversationId?.trim() || project.primaryConversationId
  if (!bindingConversationId) {
    return { conversationId: null, workspace: null, workspaceSource: 'none' }
  }

  const workspace = await getWorkspaceForConversation(bindingConversationId)
  if (!workspace) {
    return { conversationId: bindingConversationId, workspace: null, workspaceSource: 'none' }
  }

  return {
    conversationId: bindingConversationId,
    workspace,
    workspaceSource: 'conversation',
  }
}

function buildSummary(
  project: ProjectRow,
  resolvedWorkspace: WorkspaceRow | null,
  conversationId: string | null,
  workspaceSource: PaacWorkspaceSource,
): PaacWorkspaceManagerSummary {
  const projectWorkspaceId = project.workspaceId ?? null
  const resolvedWorkspaceId = resolvedWorkspace?.id ?? null
  const workspaceBound = Boolean(projectWorkspaceId && resolvedWorkspaceId && projectWorkspaceId === resolvedWorkspaceId)

  return {
    projectId: project.id,
    projectName: project.name,
    conversationId,
    projectWorkspaceId,
    resolvedWorkspaceId,
    workspaceSource,
    workspacePresent: Boolean(resolvedWorkspace),
    workspaceBound,
    workspaceMode: resolvedWorkspace?.mode ?? null,
    workspacePath: resolvedWorkspace ? getEffectiveCwd(resolvedWorkspace) : null,
    status: workspaceBound ? 'pass' : 'warn',
    current: workspaceBound
      ? `Project workspace ${resolvedWorkspaceId} is bound and ready for local execution.`
      : resolvedWorkspace
        ? `Conversation workspace ${resolvedWorkspaceId} exists, but project.workspaceId is not bound yet.`
        : 'No workspace is available to bind for this project yet.',
    controls: [
      'Bind the project to its primary conversation workspace before routing work.',
      'Keep workspace binding aligned with worker leases and task claims.',
      'Use backup and restore routes when the workspace needs recovery.',
    ],
    evidence: [
      'src/server/project-service.ts',
      'src/server/fs-service.ts',
      'src/server/workspace-utils.ts',
      'src/app/api/paac/workspaces/route.ts',
      'src/app/api/paac/backup/route.ts',
      'src/app/api/paac/restore/preview/route.ts',
      'src/app/api/paac/restore/confirm/route.ts',
      'src/server/validation-cleanup.ts',
      'docs/runbooks/paac-backup-restore.md',
    ],
  }
}

async function requireProject(projectId: string): Promise<ProjectRow> {
  const project = await getProject(projectId)
  if (!project) {
    throw new PaacWorkspaceManagerError(`Project not found: ${projectId}`, 'PAAC_WORKSPACE_NOT_FOUND', 404)
  }
  return project
}

function requireProjectInTransaction(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  projectId: string,
): ProjectRow {
  const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
  if (!project) {
    throw new PaacWorkspaceManagerError(`Project not found: ${projectId}`, 'PAAC_WORKSPACE_NOT_FOUND', 404)
  }
  return project
}

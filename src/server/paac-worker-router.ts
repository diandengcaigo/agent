import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectTaskRow, SharedResourceReservationRow, WorkspaceRow } from '@/db/schema'
import { claimReadyProjectTask } from '@/server/paac-task-service'
import { createSharedResourceReservation, summarizeSharedResourceReservations } from '@/server/shared-resource-arbitration-service'
import { getWorkspaceForConversation } from '@/server/fs-service'
import { getEffectiveCwd } from '@/server/workspace-utils'
import { getProject } from '@/server/project-service'
import { getPaacWorkerNode, updatePaacWorkerNode } from '@/server/paac-worker-registry'

export type PaacWorkerRouterStatus = 'pass' | 'warn'

export interface PaacWorkerRouterSummary {
  projectId: string
  projectName: string | null
  conversationId: string | null
  workerId: string | null
  workerStatus: string | null
  workerCapabilityTags: string[]
  workerLeaseOwner: string | null
  workerPresent: boolean
  readyTaskCount: number
  admittedWorktreeCount: number
  workspacePresent: boolean
  workspaceMode: WorkspaceRow['mode'] | null
  workspacePath: string | null
  status: PaacWorkerRouterStatus
  current: string
  controls: string[]
  evidence: string[]
  readyTaskIds: string[]
}

export interface PaacWorkerRouteResult {
  router: PaacWorkerRouterSummary
  claimedTask: ProjectTaskRow | null
  workspace: WorkspaceRow | null
  worktreeReservation: SharedResourceReservationRow | null
  worker: Awaited<ReturnType<typeof getPaacWorkerNode>> | null
}

export async function getPaacWorkerRouterSummary(
  projectId: string,
  workerId?: string | null,
): Promise<PaacWorkerRouterSummary> {
  const project = await getProject(projectId)
  if (!project) {
    return {
      projectId,
      projectName: null,
      conversationId: null,
      workerId: workerId?.trim() || null,
      workerStatus: null,
      workerCapabilityTags: [],
      workerLeaseOwner: null,
      workerPresent: false,
      readyTaskCount: 0,
      admittedWorktreeCount: 0,
      workspacePresent: false,
      workspaceMode: null,
      workspacePath: null,
      status: 'warn',
      current: 'Project not found.',
      controls: ['Keep worker routing bound to an existing project.'],
      evidence: ['src/server/project-service.ts'],
      readyTaskIds: [],
    }
  }

  const worker = workerId?.trim() ? await getPaacWorkerNode(workerId) : null

  const readyTasks = await db.query.projectTasks.findMany({
    where: eq(schema.projectTasks.projectId, projectId),
    orderBy: [desc(schema.projectTasks.createdAt)],
  })
  const readyTaskIds = readyTasks.filter((task) => task.status === 'READY').map((task) => task.id)

  const workspace = project.primaryConversationId ? await getWorkspaceForConversation(project.primaryConversationId) : null
  const admittedWorktreeCount = workspace
    ? (await summarizeSharedResourceReservations('worktree')).admitted
    : 0

  return {
    projectId: project.id,
    projectName: project.name,
    conversationId: project.primaryConversationId,
    workerId: worker?.id ?? (workerId?.trim() || null),
    workerStatus: worker?.status ?? null,
    workerCapabilityTags: worker?.capabilityTags ?? [],
    workerLeaseOwner: worker?.leaseOwner ?? null,
    workerPresent: Boolean(worker),
    readyTaskCount: readyTaskIds.length,
    admittedWorktreeCount,
    workspacePresent: Boolean(workspace),
    workspaceMode: workspace?.mode ?? null,
    workspacePath: workspace ? getEffectiveCwd(workspace) : null,
    status: worker && worker.status !== 'offline' ? 'warn' : 'warn',
    current: worker
      ? workspace
        ? `Worker ${worker.id} is ${worker.status} and can claim compatible ready project tasks in this workspace.`
        : `Worker ${worker.id} is ${worker.status}, but no workspace is bound to the project conversation yet.`
      : workspace
        ? 'Worker routing can claim ready project tasks and bind them to the current workspace.'
        : 'Worker routing can still claim ready project tasks, but no workspace is bound to the project conversation yet.',
    controls: [
      'Require a registered worker node before task claim.',
      'Match worker capability tags against the ready task kind before claim.',
      'Claim ready project tasks before starting execution.',
      'Reserve a worktree lease when the project has a bound conversation workspace.',
      'Keep workspace binding and task claim in the same worker-routing slice.',
    ],
    evidence: [
      'src/app/api/projects/[id]/tasks/claim/route.ts',
      'src/server/paac-task-service.ts',
      'src/server/shared-resource-arbitration-service.ts',
      'src/server/fs-service.ts',
      'src/server/workspace-utils.ts',
    ],
    readyTaskIds,
  }
}

export async function routePaacWorkerTask(args: {
  projectId: string
  workerId: string
  leaseMs?: number
  worktreeLeaseMs?: number
}): Promise<PaacWorkerRouteResult> {
  const project = await getProject(args.projectId)
  if (!project) {
    throw new Error(`Project not found: ${args.projectId}`)
  }
  const worker = await getPaacWorkerNode(args.workerId)
  if (!worker) {
    throw new Error(`Worker not found: ${args.workerId}`)
  }
  if (worker.status === 'offline') {
    throw new Error(`Worker is offline: ${args.workerId}`)
  }

  const claimedTask = await claimReadyProjectTask({
    projectId: args.projectId,
    leaseOwner: args.workerId,
    leaseMs: args.leaseMs,
    capabilityTags: worker.capabilityTags,
  })

  const workspace = project.primaryConversationId ? await getWorkspaceForConversation(project.primaryConversationId) : null
  let worktreeReservation: SharedResourceReservationRow | null = null

  if (claimedTask && workspace) {
    worktreeReservation = await createSharedResourceReservation({
      projectId: args.projectId,
      scopeType: 'task',
      scopeKey: claimedTask.id,
      resourceType: 'worktree',
      resourceKey: workspace.rootPath,
      ownerId: args.workerId,
      leaseMs: args.worktreeLeaseMs,
      reason: `worker ${args.workerId} claimed ${claimedTask.id}`,
    })
  }

  const updatedWorker = claimedTask
    ? await updatePaacWorkerNode(args.workerId, {
        status: 'busy',
        leaseOwner: claimedTask.id,
        notes: `claimed ${claimedTask.id}`,
      })
    : worker

  const router = await getPaacWorkerRouterSummary(args.projectId, args.workerId)
  return { router, claimedTask, workspace, worktreeReservation, worker: updatedWorker }
}

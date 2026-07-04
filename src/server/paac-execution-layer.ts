import { existsSync } from 'node:fs'
import { join } from 'node:path'

export type PaacExecutionLayerStatus = 'warn'

export interface PaacExecutionLayerCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail'
  current: string
  evidence: string[]
}

export interface PaacExecutionLayerSummary {
  workerRouterReady: boolean
  workspaceManagerReady: boolean
  recoveryPathReady: boolean
  executionLayerReady: boolean
  status: PaacExecutionLayerStatus
  current: string
  controls: string[]
  evidence: string[]
  checks: PaacExecutionLayerCheck[]
}

const SOURCE_FILES = {
  taskClaimRoute: 'src/app/api/projects/[id]/tasks/claim/route.ts',
  sharedResourceRoute: 'src/app/api/paac/shared-resource-arbitration/route.ts',
  workerRegistry: 'src/server/paac-worker-registry.ts',
  workerRegistryRoute: 'src/app/api/paac/workers/route.ts',
  workspaceManager: 'src/server/paac-workspace-manager.ts',
  workspaceManagerRoute: 'src/app/api/paac/workspaces/route.ts',
  worktreeLifecycle: 'src/server/paac-worktree-lifecycle.ts',
  worktreeRoute: 'src/app/api/paac/worktrees/route.ts',
  reviewConsole: 'src/server/paac-review-console.ts',
  reviewConsoleRoute: 'src/app/api/paac/reviews/route.ts',
  runReview: 'src/server/paac-run-review.ts',
  runReviewRoute: 'src/app/api/paac/runs/[runId]/review/route.ts',
  workspaceUtils: 'src/server/workspace-utils.ts',
  durableWorkflow: 'src/server/durable-workflow-service.ts',
  restorePreview: 'src/app/api/paac/restore/preview/route.ts',
  restoreConfirm: 'src/app/api/paac/restore/confirm/route.ts',
  backupRoute: 'src/app/api/paac/backup/route.ts',
  recoveryRunbook: 'docs/runbooks/paac-backup-restore.md',
  workerConsole: 'src/server/paac-worker-console.ts',
}

export function getPaacExecutionLayerSummary(): PaacExecutionLayerSummary {
  const taskClaimRoutePresent = existsSync(abs(SOURCE_FILES.taskClaimRoute))
  const sharedResourceRoutePresent = existsSync(abs(SOURCE_FILES.sharedResourceRoute))
  const workerRegistryPresent = existsSync(abs(SOURCE_FILES.workerRegistry))
  const workerRegistryRoutePresent = existsSync(abs(SOURCE_FILES.workerRegistryRoute))
  const workspaceManagerPresent = existsSync(abs(SOURCE_FILES.workspaceManager))
  const workspaceManagerRoutePresent = existsSync(abs(SOURCE_FILES.workspaceManagerRoute))
  const worktreeLifecyclePresent = existsSync(abs(SOURCE_FILES.worktreeLifecycle))
  const worktreeRoutePresent = existsSync(abs(SOURCE_FILES.worktreeRoute))
  const reviewConsolePresent = existsSync(abs(SOURCE_FILES.reviewConsole))
  const reviewConsoleRoutePresent = existsSync(abs(SOURCE_FILES.reviewConsoleRoute))
  const runReviewPresent = existsSync(abs(SOURCE_FILES.runReview))
  const runReviewRoutePresent = existsSync(abs(SOURCE_FILES.runReviewRoute))
  const workspaceUtilsPresent = existsSync(abs(SOURCE_FILES.workspaceUtils))
  const durableWorkflowPresent = existsSync(abs(SOURCE_FILES.durableWorkflow))
  const restorePreviewPresent = existsSync(abs(SOURCE_FILES.restorePreview))
  const restoreConfirmPresent = existsSync(abs(SOURCE_FILES.restoreConfirm))
  const backupRoutePresent = existsSync(abs(SOURCE_FILES.backupRoute))
  const recoveryRunbookPresent = existsSync(abs(SOURCE_FILES.recoveryRunbook))

  const workerRouterReady =
    taskClaimRoutePresent &&
    sharedResourceRoutePresent &&
    workerRegistryPresent &&
    workerRegistryRoutePresent
  const workspaceManagerReady =
    workspaceManagerPresent &&
    workspaceManagerRoutePresent &&
    worktreeLifecyclePresent &&
    worktreeRoutePresent &&
    reviewConsolePresent &&
    reviewConsoleRoutePresent &&
    runReviewPresent &&
    runReviewRoutePresent &&
    workspaceUtilsPresent &&
    restorePreviewPresent &&
    restoreConfirmPresent &&
    backupRoutePresent
  const recoveryPathReady = durableWorkflowPresent && recoveryRunbookPresent
  const executionLayerReady = workerRouterReady && workspaceManagerReady && recoveryPathReady

  return {
    workerRouterReady,
    workspaceManagerReady,
    recoveryPathReady,
    executionLayerReady,
    status: 'warn',
    current: executionLayerReady
      ? 'Execution layer is visible as file-backed evidence, including worker routing, worktree lifecycle, review console, and run review.'
      : 'Execution layer wiring is still incomplete and should stay visible as a staged PR-016 slice.',
    controls: [
      'Keep task claiming and shared-resource arbitration aligned as the worker-routing front door.',
      'Keep worker registry, capability matching, and worker status fresh before task claim.',
      'Keep workspace binding, path resolution, backup, and restore entrypoints bound to the same local workspace model.',
      'Treat durable workflow and recovery docs as the recovery boundary for execution layer changes.',
    ],
      evidence: [
        SOURCE_FILES.taskClaimRoute,
        SOURCE_FILES.sharedResourceRoute,
        SOURCE_FILES.workerRegistry,
        SOURCE_FILES.workerRegistryRoute,
        SOURCE_FILES.workspaceManager,
        SOURCE_FILES.workspaceManagerRoute,
        SOURCE_FILES.worktreeLifecycle,
        SOURCE_FILES.worktreeRoute,
        SOURCE_FILES.reviewConsole,
        SOURCE_FILES.reviewConsoleRoute,
        SOURCE_FILES.runReview,
        SOURCE_FILES.runReviewRoute,
        SOURCE_FILES.workspaceUtils,
        SOURCE_FILES.durableWorkflow,
        SOURCE_FILES.restorePreview,
      SOURCE_FILES.restoreConfirm,
      SOURCE_FILES.backupRoute,
      SOURCE_FILES.recoveryRunbook,
      SOURCE_FILES.workerConsole,
    ],
    checks: [
      {
        id: 'worker-router',
        title: 'Worker router front door',
        target: 'Task claim, shared-resource arbitration, and worker registry stay visible as the worker routing front door.',
        status: workerRouterReady ? 'pass' : 'fail',
        current: workerRouterReady
          ? 'task claim, arbitration, and registry routes present'
          : 'worker routing route evidence missing',
        evidence: [
          SOURCE_FILES.taskClaimRoute,
          SOURCE_FILES.sharedResourceRoute,
          SOURCE_FILES.workerRegistry,
          SOURCE_FILES.workerRegistryRoute,
        ],
      },
      {
        id: 'workspace-manager',
        title: 'Workspace manager boundary',
        target: 'Workspace binding, path resolution, and restore/backup entrypoints stay coupled.',
        status: workspaceManagerReady ? 'pass' : 'fail',
        current: workspaceManagerReady
          ? 'workspace binding and recovery route evidence present'
          : 'workspace manager route evidence missing',
        evidence: [
          SOURCE_FILES.workspaceManager,
          SOURCE_FILES.workspaceManagerRoute,
          SOURCE_FILES.worktreeLifecycle,
          SOURCE_FILES.worktreeRoute,
          SOURCE_FILES.reviewConsole,
          SOURCE_FILES.reviewConsoleRoute,
          SOURCE_FILES.runReview,
          SOURCE_FILES.runReviewRoute,
          SOURCE_FILES.workspaceUtils,
          SOURCE_FILES.restorePreview,
          SOURCE_FILES.restoreConfirm,
          SOURCE_FILES.backupRoute,
        ],
      },
      {
        id: 'recovery-path',
        title: 'Recovery path',
        target: 'Durable workflow and recovery docs stay surfaced together.',
        status: recoveryPathReady ? 'pass' : 'fail',
        current: recoveryPathReady ? 'durable workflow and recovery runbook present' : 'recovery path evidence missing',
        evidence: [SOURCE_FILES.durableWorkflow, SOURCE_FILES.recoveryRunbook],
      },
    ],
  }
}

function abs(relPath: string): string {
  return join(process.cwd(), relPath)
}

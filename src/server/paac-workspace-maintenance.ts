import { existsSync } from 'node:fs'
import { join } from 'node:path'

import Database from 'better-sqlite3'

import { bootstrapDatabase } from '@/db/bootstrap'

import {
  buildValidationCleanupPlan,
  runValidationCleanup,
  type ValidationCleanupPlan,
} from './validation-cleanup'

export interface PaacWorkspaceMaintenanceSummary extends ValidationCleanupPlan {
  cleanupRunbookReady: boolean
  restorePreviewRouteReady: boolean
  restoreConfirmRouteReady: boolean
  backupRouteReady: boolean
  status: 'pass' | 'warn'
  current: string
  controls: string[]
  evidence: string[]
}

export interface PaacWorkspaceMaintenanceResult extends PaacWorkspaceMaintenanceSummary {
  applied: boolean
  deletedConversations: number
  deletedAgents: number
  deletedDirectories: number
}

export interface PaacWorkspaceMaintenanceOptions {
  dataDir?: string
  dbPath?: string
  apply?: boolean
  conversationTitlePrefixes?: string[]
  agentIdPrefixes?: string[]
  agentNamePrefixes?: string[]
}

const SOURCE_FILES = {
  validationCleanup: 'src/server/validation-cleanup.ts',
  validationCleanupRunbook: 'docs/runbooks/paac-validation-cleanup.md',
  backupRoute: 'src/app/api/paac/backup/route.ts',
  restorePreviewRoute: 'src/app/api/paac/restore/preview/route.ts',
  restoreConfirmRoute: 'src/app/api/paac/restore/confirm/route.ts',
}

export function getPaacWorkspaceMaintenanceSummary(
  options: PaacWorkspaceMaintenanceOptions = {},
): PaacWorkspaceMaintenanceSummary {
  const sqlite = openDatabase(options)
  try {
    const plan = buildValidationCleanupPlan(sqlite, options)
    return buildSummary(plan)
  } finally {
    sqlite.close()
  }
}

export function runPaacWorkspaceMaintenance(
  options: PaacWorkspaceMaintenanceOptions = {},
): PaacWorkspaceMaintenanceResult {
  const cleanup = runValidationCleanup(options)
  return {
    ...buildSummary(cleanup),
    applied: cleanup.applied,
    deletedConversations: cleanup.deletedConversations,
    deletedAgents: cleanup.deletedAgents,
    deletedDirectories: cleanup.deletedDirectories,
  }
}

function buildSummary(plan: ValidationCleanupPlan): PaacWorkspaceMaintenanceSummary {
  const cleanupRunbookReady = existsSync(abs(SOURCE_FILES.validationCleanupRunbook))
  const restorePreviewRouteReady = existsSync(abs(SOURCE_FILES.restorePreviewRoute))
  const restoreConfirmRouteReady = existsSync(abs(SOURCE_FILES.restoreConfirmRoute))
  const backupRouteReady = existsSync(abs(SOURCE_FILES.backupRoute))
  const status =
    cleanupRunbookReady && restorePreviewRouteReady && restoreConfirmRouteReady && backupRouteReady
      ? 'pass'
      : 'warn'

  return {
    ...plan,
    cleanupRunbookReady,
    restorePreviewRouteReady,
    restoreConfirmRouteReady,
    backupRouteReady,
    status,
    current:
      plan.conversations.length > 0 || plan.agents.length > 0 || plan.directories.length > 0
        ? `Validation cleanup matched ${plan.conversations.length} conversation(s), ${plan.agents.length} agent(s), and ${plan.directories.length} directory target(s).`
        : 'Validation cleanup found no matching residue to remove.',
    controls: [
      'Dry-run cleanup before applying it.',
      'Keep restore routes and the cleanup runbook visible as the recovery boundary.',
      'Do not apply cleanup outside the validation residue set.',
    ],
    evidence: [
      SOURCE_FILES.validationCleanup,
      SOURCE_FILES.validationCleanupRunbook,
      SOURCE_FILES.backupRoute,
      SOURCE_FILES.restorePreviewRoute,
      SOURCE_FILES.restoreConfirmRoute,
    ],
  }
}

function openDatabase(options: PaacWorkspaceMaintenanceOptions): Database.Database {
  const dataDir = resolveDataDir(options.dataDir)
  const dbPath = options.dbPath ?? join(dataDir, 'agenthub.db')
  const dbExisted = existsSync(dbPath)
  const sqlite = new Database(dbPath, { fileMustExist: false })
  sqlite.pragma('foreign_keys = ON')
  if (!dbExisted) {
    bootstrapDatabase(sqlite)
  }
  return sqlite
}

function resolveDataDir(dataDir: string | undefined): string {
  return dataDir ? dataDir : process.env.AGENTHUB_DATA_DIR ?? join(process.cwd(), '.agenthub-data')
}

function abs(relPath: string): string {
  return join(process.cwd(), relPath)
}

import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { getTenantIsolationSuiteSummary } from '@/server/tenant-isolation-suite'

export type PaacWorkerConsoleStatus = 'warn'

export interface PaacWorkerConsoleSummary {
  reviewCycleCount: number
  openReviewCycleCount: number
  workspaceGuardSignals: number
  controlSurfaceSignals: number
  restorePreviewRoutePresent: boolean
  restoreConfirmRoutePresent: boolean
  backupRoutePresent: boolean
  recoveryRunbookPresent: boolean
  status: PaacWorkerConsoleStatus
  current: string
  controls: string[]
  evidence: string[]
  reviewCycleIds: string[]
}

export async function getPaacWorkerConsoleSummary(): Promise<PaacWorkerConsoleSummary> {
  const [reviewCycles, tenantIsolationSuite] = await Promise.all([
    db.query.reviewCycles.findMany({
      orderBy: [desc(schema.reviewCycles.createdAt)],
      limit: 25,
    }),
    getTenantIsolationSuiteSummary(),
  ])

  const openReviewCycles = reviewCycles.filter((cycle) => cycle.status !== 'completed' && cycle.status !== 'rejected')
  const restorePreviewRoutePresent = existsSync(abs('src/app/api/paac/restore/preview/route.ts'))
  const restoreConfirmRoutePresent = existsSync(abs('src/app/api/paac/restore/confirm/route.ts'))
  const backupRoutePresent = existsSync(abs('src/app/api/paac/backup/route.ts'))
  const recoveryRunbookPresent = existsSync(abs('docs/runbooks/paac-backup-restore.md'))

  return {
    reviewCycleCount: reviewCycles.length,
    openReviewCycleCount: openReviewCycles.length,
    workspaceGuardSignals: tenantIsolationSuite.workspaceGuardSignals,
    controlSurfaceSignals: tenantIsolationSuite.controlSurfaceSignals,
    restorePreviewRoutePresent,
    restoreConfirmRoutePresent,
    backupRoutePresent,
    recoveryRunbookPresent,
    status: 'warn',
    current:
      'Worker console aggregates review cycles, workspace guards, and recovery entry points into one operational surface.',
    controls: [
      'Keep review cycle state visible until approval or rejection closes the loop.',
      'Use tenant isolation and recovery evidence as the control-plane backstop for workspace work.',
      'Treat restore and backup entrypoints as surfaced capabilities, not separate hidden flows.',
    ],
    evidence: [
      'src/app/api/review-cycles/route.ts',
      'src/app/api/paac/tenant-isolation-suite/route.ts',
      'src/app/api/paac/restore/preview/route.ts',
      'src/app/api/paac/restore/confirm/route.ts',
      'src/app/api/paac/backup/route.ts',
      'docs/runbooks/paac-backup-restore.md',
      'src/app/management/paac/page.tsx',
    ],
    reviewCycleIds: reviewCycles.map((cycle) => cycle.id),
  }
}

function abs(relPath: string): string {
  return join(process.cwd(), relPath)
}

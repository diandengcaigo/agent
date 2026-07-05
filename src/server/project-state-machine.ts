import type { ProjectRow } from '@/db/schema'

export type ProjectStatus = ProjectRow['status']

const TERMINAL_STATUSES = new Set<ProjectStatus>(['COMPLETED', 'TERMINATED'])

const ALLOWED_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  DRAFT: ['DISCOVERY', 'PLANNING', 'TERMINATED'],
  DISCOVERY: ['PLANNING', 'PAUSED', 'FAILED', 'TERMINATED'],
  PLANNING: ['EXECUTING', 'AWAITING_APPROVAL', 'PAUSED', 'FAILED', 'TERMINATED'],
  EXECUTING: ['VERIFYING', 'AWAITING_APPROVAL', 'PAUSED', 'FAILED', 'TERMINATED'],
  VERIFYING: ['DEPLOYING', 'COMPLETED', 'PAUSED', 'FAILED', 'TERMINATED'],
  AWAITING_APPROVAL: ['PLANNING', 'EXECUTING', 'DEPLOYING', 'PAUSED', 'TERMINATED'],
  DEPLOYING: ['COMPLETED', 'PAUSED', 'FAILED', 'TERMINATED'],
  PAUSED: ['DISCOVERY', 'PLANNING', 'EXECUTING', 'VERIFYING', 'DEPLOYING', 'TERMINATED'],
  FAILED: ['PLANNING', 'TERMINATED'],
  COMPLETED: [],
  TERMINATED: [],
}

export function canTransitionProject(from: ProjectStatus, to: ProjectStatus): boolean {
  if (from === to) return !TERMINAL_STATUSES.has(from)
  return ALLOWED_TRANSITIONS[from].includes(to)
}

export function buildProjectExecutionPath(status: ProjectStatus): Array<{ label: ProjectStatus; active: boolean }> {
  const ordered: ProjectStatus[] = [
    'DRAFT',
    'DISCOVERY',
    'PLANNING',
    'EXECUTING',
    'VERIFYING',
    'AWAITING_APPROVAL',
    'DEPLOYING',
    'COMPLETED',
  ]
  const index = ordered.indexOf(status)
  return ordered.map((label, currentIndex) => ({
    label,
    active: currentIndex <= Math.max(index, 0),
  }))
}

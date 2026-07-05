import type { ProjectTaskRow } from '@/db/schema'

export type TaskStatus = ProjectTaskRow['status']

export function deriveTaskStatusAfterDependencyCheck(dependenciesSatisfied: boolean): TaskStatus {
  return dependenciesSatisfied ? 'READY' : 'WAITING_DEPENDENCY'
}

export function deriveRecoveredTaskStatus(dependencyStatuses: TaskStatus[]): TaskStatus {
  return dependencyStatuses.every((status) => status === 'COMPLETED') ? 'READY' : 'WAITING_DEPENDENCY'
}

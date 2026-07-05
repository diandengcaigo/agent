import { getProject } from './project-service'
import {
  buildConversationContextCompactionPlan,
  getConversationContextSnapshot,
  previewConversationContextMerge,
} from './context-broker-service'

export interface ProjectContextBrokerSummary {
  projectId: string
  primaryConversationId: string | null
  status: 'BLOCKED' | 'READY'
  reason: string | null
  blockers: string[]
  nextStep: string
  snapshot: Awaited<ReturnType<typeof getConversationContextSnapshot>> | null
  mergePreview: Awaited<ReturnType<typeof previewConversationContextMerge>> | null
  compactionPlan: Awaited<ReturnType<typeof buildConversationContextCompactionPlan>> | null
}

export async function getProjectContextBrokerSummary(projectId: string): Promise<ProjectContextBrokerSummary> {
  const project = await getProject(projectId)
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  if (!project.primaryConversationId) {
    return {
      projectId,
      primaryConversationId: null,
      status: 'BLOCKED',
      reason: 'Primary conversation is missing',
      blockers: ['Primary conversation is missing'],
      nextStep: 'Bind a primary conversation to the project before using the context broker.',
      snapshot: null,
      mergePreview: null,
      compactionPlan: null,
    }
  }

  const [snapshot, mergePreview] = await Promise.all([
    getConversationContextSnapshot(project.primaryConversationId),
    previewConversationContextMerge(project.primaryConversationId),
  ])
  const compactionPlan = await buildConversationContextCompactionPlan(project.primaryConversationId)

  const blockers = [
    snapshot.status === 'COMPACT_NEEDED'
      ? `Conversation is compacting ${snapshot.mergeCandidateCount} candidate message(s)`
      : null,
    snapshot.latestSummary ? null : 'Conversation has no summary yet',
  ].filter((item): item is string => item !== null)

  return {
    projectId,
    primaryConversationId: project.primaryConversationId,
    status: blockers.length > 0 ? 'BLOCKED' : 'READY',
    reason: blockers[0] ?? null,
    blockers,
    nextStep: blockers.length > 0
      ? 'Run context compaction or continue working until a summary is created.'
      : 'Context broker is ready. Keep the conversation compact and the summary fresh.',
    snapshot,
    mergePreview,
    compactionPlan,
  }
}

import { and, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectRow } from '@/db/schema'
import type { ArtifactContent, DiffHunk } from '@/shared/types'

import { AppError } from './app-error'
import { getProject } from './project-service'

export interface ProjectDiffReviewHunk extends DiffHunk {
  addedLineCount: number
  removedLineCount: number
}

export interface ProjectDiffReviewSummary {
  projectId: string | null
  projectName: string | null
  conversationId: string | null
  conversationTitle: string | null
  artifactId: string | null
  artifactTitle: string | null
  targetArtifactId: string | null
  applied: boolean
  createdAt: number | null
  status: 'ready' | 'missing'
  error: string | null
  hunkCount: number
  addedLineCount: number
  removedLineCount: number
  hunks: ProjectDiffReviewHunk[]
  current: string
  controls: string[]
  evidenceRefs: string[]
}

export class ProjectDiffReviewError extends AppError {}

export async function getLatestProjectDiffReviewSummary(projectId: string): Promise<ProjectDiffReviewSummary> {
  const project = await getProject(projectId)
  if (!project) {
    return missingSummary(null, null, `project:${projectId}:latest-diff`, 'Project not found', ['src/server/project-service.ts', 'src/db/schema.ts'])
  }

  const latestArtifact = await db
    .select({
      id: schema.artifacts.id,
      conversationId: schema.artifacts.conversationId,
      title: schema.artifacts.title,
      content: schema.artifacts.content,
      createdAt: schema.artifacts.createdAt,
      conversationTitle: schema.conversations.title,
    })
    .from(schema.artifacts)
    .innerJoin(schema.conversations, eq(schema.artifacts.conversationId, schema.conversations.id))
    .where(and(eq(schema.conversations.projectId, projectId), eq(schema.artifacts.type, 'diff')))
    .orderBy(desc(schema.artifacts.createdAt))
    .limit(1)
    .get()

  if (!latestArtifact) {
    return missingSummary(
      project,
      project.primaryConversationId ?? null,
      `project:${projectId}:latest-diff`,
      'No diff artifact found for this project yet.',
      ['src/server/artifact-service.ts', 'src/server/artifact-content.ts', 'src/db/schema.ts'],
    )
  }

  const content = latestArtifact.content as ArtifactContent
  if (content.type !== 'diff') {
    throw new ProjectDiffReviewError(
      `Latest artifact is not a diff artifact: ${latestArtifact.id}`,
      'PROJECT_DIFF_REVIEW_INVALID_STATE',
      500,
    )
  }

  const hunks = content.hunks.map((hunk) => normalizeHunk(hunk))
  const addedLineCount = hunks.reduce((total, hunk) => total + hunk.addedLineCount, 0)
  const removedLineCount = hunks.reduce((total, hunk) => total + hunk.removedLineCount, 0)

  return {
    projectId: project.id,
    projectName: project.name,
    conversationId: latestArtifact.conversationId,
    conversationTitle: latestArtifact.conversationTitle,
    artifactId: latestArtifact.id,
    artifactTitle: latestArtifact.title,
    targetArtifactId: content.targetArtifactId,
    applied: content.applied,
    createdAt: latestArtifact.createdAt,
    status: 'ready',
    error: null,
    hunkCount: hunks.length,
    addedLineCount,
    removedLineCount,
    hunks,
    current: `Diff review is ready for artifact ${latestArtifact.id} with ${hunks.length} hunk(s).`,
    controls: [
      'Review the raw diff hunks before treating the change as accepted.',
      'Use the exact artifact JSON to inspect the stored patch payload.',
      'Keep the review tied to the project conversation that produced the artifact.',
    ],
    evidenceRefs: [
      'src/server/artifact-service.ts',
      'src/server/artifact-content.ts',
      'src/components/artifact-preview-panel.tsx',
      'src/app/api/artifacts/[id]/preview/route.ts',
    ],
  }
}

function missingSummary(
  project: ProjectRow | null,
  conversationId: string | null,
  artifactId: string,
  error: string,
  evidenceRefs: string[],
): ProjectDiffReviewSummary {
  return {
    projectId: project?.id ?? null,
    projectName: project?.name ?? null,
    conversationId,
    conversationTitle: null,
    artifactId,
    artifactTitle: null,
    targetArtifactId: null,
    applied: false,
    createdAt: null,
    status: 'missing',
    error,
    hunkCount: 0,
    addedLineCount: 0,
    removedLineCount: 0,
    hunks: [],
    current: error,
    controls: [
      'Create or select a diff artifact before opening the Git diff review.',
      'Use the artifact preview flow to inspect the patch payload once it exists.',
      'Keep diff review scoped to the project conversation that produced the artifact.',
    ],
    evidenceRefs,
  }
}

function normalizeHunk(hunk: DiffHunk): ProjectDiffReviewHunk {
  const addedLineCount = hunk.lines.filter((line) => line.startsWith('+')).length
  const removedLineCount = hunk.lines.filter((line) => line.startsWith('-')).length
  return {
    ...hunk,
    addedLineCount,
    removedLineCount,
  }
}

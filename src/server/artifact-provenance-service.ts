import { desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ArtifactProvenanceRow, ProjectReleaseManifestRow } from '@/db/schema'
import { newArtifactProvenanceId, newProjectReleaseManifestId } from '@/server/ids'

export interface RecordArtifactProvenanceInput {
  artifactId: string
  projectId: string
  conversationId: string
  sourceKind: ArtifactProvenanceRow['sourceKind']
  agentId?: string | null
  runId?: string | null
  taskId?: string | null
  toolInvocationId?: string | null
  receipt?: Record<string, unknown> | null
}

export interface CreateReleaseManifestInput {
  projectId: string
  title: string
  createdBy: string
  summary?: string | null
}

export async function recordArtifactProvenance(
  input: RecordArtifactProvenanceInput,
): Promise<ArtifactProvenanceRow> {
  const now = Date.now()
  const id = newArtifactProvenanceId()
  await db
    .insert(schema.artifactProvenance)
    .values({
      id,
      artifactId: input.artifactId,
      projectId: input.projectId,
      conversationId: input.conversationId,
      sourceKind: input.sourceKind,
      agentId: input.agentId ?? null,
      runId: input.runId ?? null,
      taskId: input.taskId ?? null,
      toolInvocationId: input.toolInvocationId ?? null,
      receipt: input.receipt ?? null,
      createdAt: now,
    })
    .run()
  const row = await db.query.artifactProvenance.findFirst({ where: eq(schema.artifactProvenance.id, id) })
  if (!row) {
    throw new Error(`Artifact provenance not found after insert: ${id}`)
  }
  return row
}

export async function listArtifactProvenance(artifactId: string): Promise<ArtifactProvenanceRow | null> {
  return (await db.query.artifactProvenance.findFirst({ where: eq(schema.artifactProvenance.artifactId, artifactId) })) ?? null
}

export async function listProjectReleaseManifests(
  projectId: string,
): Promise<ProjectReleaseManifestRow[]> {
  return db.query.projectReleaseManifests.findMany({
    where: eq(schema.projectReleaseManifests.projectId, projectId),
    orderBy: [desc(schema.projectReleaseManifests.createdAt)],
  })
}

export async function createProjectReleaseManifest(
  input: CreateReleaseManifestInput,
): Promise<ProjectReleaseManifestRow> {
  const projectId = input.projectId.trim()
  const title = input.title.trim()
  const createdBy = input.createdBy.trim()
  if (!projectId || !title || !createdBy) {
    throw new Error('projectId, title, and createdBy are required')
  }

  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const conversationId = project.primaryConversationId
  const artifacts = conversationId
    ? await db.query.artifacts.findMany({
        where: eq(schema.artifacts.conversationId, conversationId),
        orderBy: [desc(schema.artifacts.createdAt)],
      })
    : []
  const provenanceRows = artifacts.length > 0
    ? await db.query.artifactProvenance.findMany({
        where: inArray(
          schema.artifactProvenance.artifactId,
          artifacts.map((artifact) => artifact.id),
        ),
      })
    : []
  const now = Date.now()
  const id = newProjectReleaseManifestId()
  const snapshot = {
    generatedAt: now,
    projectStatus: project.status,
    projectVersion: project.version,
    projectUpdatedAt: project.updatedAt,
    conversationId,
    artifacts: artifacts.map((artifact) => ({
      id: artifact.id,
      title: artifact.title,
      type: artifact.type,
      version: artifact.version,
      parentArtifactId: artifact.parentArtifactId,
      createdAt: artifact.createdAt,
    })),
    provenance: provenanceRows.map((row) => ({
      artifactId: row.artifactId,
      sourceKind: row.sourceKind,
      agentId: row.agentId,
      runId: row.runId,
      taskId: row.taskId,
      toolInvocationId: row.toolInvocationId,
    })),
  }

  await db
    .insert(schema.projectReleaseManifests)
    .values({
      id,
      projectId,
      title,
      summary: input.summary?.trim() || null,
      snapshot,
      createdBy,
      createdAt: now,
    })
    .run()

  const row = await db.query.projectReleaseManifests.findFirst({
    where: eq(schema.projectReleaseManifests.id, id),
  })
  if (!row) {
    throw new Error(`Project release manifest not found after insert: ${id}`)
  }
  return row
}

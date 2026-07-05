import { asc, eq, desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { buildArtifactContent } from '@/server/artifact-content'
import { createConversation } from '@/server/conversation-service'
import { appendProjectEvent } from '@/server/paac-event-service'
import { createProjectApproval } from '@/server/paac-approval-service'
import { createProjectTask } from '@/server/paac-task-service'
import { createProjectReleaseManifest, recordArtifactProvenance } from '@/server/artifact-provenance-service'
import { createProject, transitionProject } from '@/server/project-service'
import { newArtifactId, newProjectCheckpointId } from '@/server/ids'

export interface CreateGoldenPathProjectInput {
  name?: string
  goal?: string
  primaryConversationId?: string | null
  createdBy?: string
}

export async function createGoldenPathProject(input: CreateGoldenPathProjectInput) {
  const name = input.name?.trim() || 'Todo Web App'
  const goal = input.goal?.trim() || 'Ship a Todo Web App from planning through preview, approval, audit, and recovery.'
  const createdBy = input.createdBy?.trim() || 'local-user'
  const primaryConversationId = input.primaryConversationId ?? (await ensureGoldenPathConversation(name))

  const project = await createProject({
    name,
    goal,
    primaryConversationId,
    autonomyLevel: 1,
    budgetTokens: 50000,
    budgetCostMicros: 10_000_000,
  })

  const prdArtifact = await maybeCreatePrdArtifact(project.id)

  const prdTask = await createProjectTask({
    projectId: project.id,
    title: 'Draft PRD',
    description: 'Write the product requirements and acceptance criteria for the Todo Web App.',
    kind: 'planning',
  })
  const buildTask = await createProjectTask({
    projectId: project.id,
    title: 'Implement app shell and task flow',
    description: 'Build the Todo Web App shell, list view, and task editing flow.',
    kind: 'implementation',
    dependsOnTaskIds: [prdTask.id],
  })
  const verifyTask = await createProjectTask({
    projectId: project.id,
    title: 'Verify preview and recovery',
    description: 'Validate preview, audit, outbox, and recovery surfaces.',
    kind: 'verification',
    dependsOnTaskIds: [buildTask.id],
  })

  const approval = await createProjectApproval({
    projectId: project.id,
    taskId: buildTask.id,
    riskLevel: 'high',
    request: {
      action: 'npm.install',
      reason: 'Todo Web App template may need dependencies before implementation.',
      affectedTasks: [prdTask.id, buildTask.id, verifyTask.id],
    },
  })

  const seededEvent = await appendProjectEvent({
    projectId: project.id,
    type: 'project.golden_path.seeded',
    actorType: 'system',
    payload: {
      template: 'todo_web_app',
      taskIds: [prdTask.id, buildTask.id, verifyTask.id],
      approvalId: approval.id,
      artifactId: prdArtifact?.id ?? null,
    },
  })

  const activated = await transitionProject(project.id, {
    expectedVersion: project.version,
    status: 'PLANNING',
    reason: 'Golden path seeded',
  })

  const checkpoint = await createProjectCheckpointLike(project.id, createdBy, {
    label: 'golden-path-seed',
    summary: 'Initial Todo Web App template with PRD task, implementation task, verification task, and approval.',
  })

  const manifest = await createProjectReleaseManifest({
    projectId: project.id,
    title: `${name} release manifest`,
    summary: 'Frozen snapshot of the seeded Todo Web App golden path.',
    createdBy,
  })

  return {
    project: activated,
    primaryConversationId,
    seededEvent,
    prdTask,
    buildTask,
    verifyTask,
    approval,
    prdArtifact: prdArtifact ?? null,
    checkpoint,
    manifest,
  }
}

async function ensureGoldenPathConversation(projectName: string): Promise<string> {
  const agents = await db.query.agents.findMany({
    orderBy: [desc(schema.agents.isBuiltin), asc(schema.agents.createdAt)],
  })
  const agent = agents[0]
  if (!agent) {
    throw new Error('Golden path seed requires at least one agent to create a project conversation')
  }

  const conversation = await createConversation({
    title: `${projectName} workspace`,
    mode: 'single',
    agentIds: [agent.id],
  })

  return conversation.id
}

async function maybeCreatePrdArtifact(projectId: string) {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project?.primaryConversationId) return null
  const agent = await db.query.agents.findFirst({
    where: eq(schema.agents.isBuiltin, true),
  })
  if (!agent) return null

  const artifactId = newArtifactId()
  const content = buildArtifactContent('document', {
    format: 'markdown',
    content: [
      '# Todo Web App PRD',
      '',
      '## Goal',
      'Ship a task-centric web app with approvals, audit, and recovery.',
      '',
      '## Constraints',
      '- Preserve the AgentHub shell',
      '- Keep task DAG observable',
      '- Make approvals recoverable',
    ].join('\n'),
  })
  if (!content) return null

  const createdAt = Date.now()
  await db.insert(schema.artifacts).values({
    id: artifactId,
    conversationId: project.primaryConversationId,
    type: 'document',
    title: 'Todo Web App PRD',
    content,
    version: 1,
    parentArtifactId: null,
    createdByAgentId: agent.id,
    createdAt,
  }).run()

  await recordArtifactProvenance({
    artifactId,
    projectId,
    conversationId: project.primaryConversationId,
    sourceKind: 'system_generated',
    agentId: agent.id,
    runId: null,
    taskId: null,
    toolInvocationId: null,
    receipt: {
      template: 'todo_web_app',
      artifactTitle: 'Todo Web App PRD',
    },
  })

  return await db.query.artifacts.findFirst({ where: eq(schema.artifacts.id, artifactId) })
}

async function createProjectCheckpointLike(
  projectId: string,
  createdBy: string,
  input: { label: string; summary?: string | null },
) {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) throw new Error(`Project not found: ${projectId}`)
  const now = Date.now()
  const id = newProjectCheckpointId()
  const snapshot = {
    generatedAt: now,
    projectStatus: project.status,
    projectVersion: project.version,
    projectUpdatedAt: project.updatedAt,
  }
  await db.insert(schema.projectCheckpoints).values({
    id,
    projectId,
    label: input.label,
    summary: input.summary ?? null,
    snapshot,
    createdBy,
    createdAt: now,
  }).run()
  const checkpoint = await db.query.projectCheckpoints.findFirst({ where: eq(schema.projectCheckpoints.id, id) })
  if (!checkpoint) throw new Error(`Checkpoint not found after insert: ${id}`)
  return checkpoint
}

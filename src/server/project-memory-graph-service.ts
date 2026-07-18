import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { ProjectMemoryNodeSchema, type ProjectMemoryNode } from '@/shared/roadmap-domain-contracts'

export interface ProjectMemoryGraphEdge {
  id: string
  from: string
  to: string
  kind: 'source' | 'mentions' | 'produced' | 'evidence'
}

export interface ProjectMemoryGraphSnapshot {
  projectId: string
  nodes: ProjectMemoryNode[]
  edges: ProjectMemoryGraphEdge[]
  sourceSummary: {
    memoryCount: number
    taskCount: number
    eventCount: number
    artifactCount: number
  }
}

export async function getProjectMemoryGraph(projectId: string): Promise<ProjectMemoryGraphSnapshot> {
  const [memories, tasks, events, artifacts] = await Promise.all([
    db.query.projectMemories.findMany({
      where: eq(schema.projectMemories.projectId, projectId),
      orderBy: [desc(schema.projectMemories.updatedAt)],
      limit: 50,
    }),
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
      orderBy: [desc(schema.projectTasks.updatedAt)],
      limit: 50,
    }),
    db.query.projectEvents.findMany({
      where: eq(schema.projectEvents.projectId, projectId),
      orderBy: [desc(schema.projectEvents.eventOrdinal)],
      limit: 50,
    }),
    db.query.artifactProvenance.findMany({
      where: eq(schema.artifactProvenance.projectId, projectId),
      orderBy: [desc(schema.artifactProvenance.createdAt)],
      limit: 50,
    }),
  ])

  const nodes: ProjectMemoryNode[] = [
    ...memories.map((memory) =>
      ProjectMemoryNodeSchema.parse({
        id: `memory:${memory.id}`,
        projectId,
        scope: 'project',
        kind: memory.type === 'decision' ? 'decision' : 'fact',
        title: `${memory.type}: ${memory.content.slice(0, 48)}`,
        summary: memory.content,
        sourceEvidence: memory.sourceSessionId
          ? [{ kind: 'event', id: memory.sourceSessionId, label: memory.source }]
          : [],
        inheritedFromGlobal: false,
        confidence: Math.min(1, Math.max(0.2, memory.relevanceScore / 10)),
        updatedAt: memory.updatedAt,
      }),
    ),
    ...tasks.map((task) =>
      ProjectMemoryNodeSchema.parse({
        id: `task:${task.id}`,
        projectId,
        scope: 'project',
        kind: 'fact',
        title: task.title,
        summary: `${task.status} ${task.kind} task with role ${task.role}.`,
        sourceEvidence: [{ kind: 'event', id: task.id, label: 'project_task' }],
        inheritedFromGlobal: false,
        confidence: 0.8,
        updatedAt: task.updatedAt,
      }),
    ),
    ...events.map((event) =>
      ProjectMemoryNodeSchema.parse({
        id: `event:${event.id}`,
        projectId,
        scope: 'project',
        kind: 'fact',
        title: event.type,
        summary: `Project event #${event.eventOrdinal} by ${event.actorType}.`,
        sourceEvidence: [{ kind: 'event', id: event.id, label: event.type }],
        inheritedFromGlobal: false,
        confidence: 0.9,
        updatedAt: event.createdAt,
      }),
    ),
    ...artifacts.map((artifact) =>
      ProjectMemoryNodeSchema.parse({
        id: `artifact:${artifact.artifactId}`,
        projectId,
        scope: 'project',
        kind: 'artifact',
        title: artifact.artifactId,
        summary: `${artifact.sourceKind} artifact from ${artifact.agentId ?? 'unknown agent'}.`,
        sourceEvidence: artifact.taskId ? [{ kind: 'event', id: artifact.taskId, label: 'task provenance' }] : [],
        inheritedFromGlobal: false,
        confidence: 0.85,
        updatedAt: artifact.createdAt,
      }),
    ),
  ]

  const edges: ProjectMemoryGraphEdge[] = [
    ...events
      .filter((event) => event.taskId)
      .map((event) => ({
        id: `edge:event:${event.id}`,
        from: `task:${event.taskId}`,
        to: `event:${event.id}`,
        kind: 'source' as const,
      })),
    ...artifacts
      .filter((artifact) => artifact.taskId)
      .map((artifact) => ({
        id: `edge:artifact:${artifact.artifactId}`,
        from: `task:${artifact.taskId}`,
        to: `artifact:${artifact.artifactId}`,
        kind: 'produced' as const,
      })),
  ]

  return {
    projectId,
    nodes,
    edges,
    sourceSummary: {
      memoryCount: memories.length,
      taskCount: tasks.length,
      eventCount: events.length,
      artifactCount: artifacts.length,
    },
  }
}

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ProjectTaskRow } from '@/db/schema'
import { ApiErrorEnvelopeSchema, TaskDetailSchema } from '@/shared/roadmap-domain-contracts'

const workspace = vi.hoisted(() => ({
  getProjectWorkspaceTask: vi.fn(),
  getProjectWorkspaceTaskDetailSources: vi.fn(),
}))

vi.mock('@/server/project-workspace', () => workspace)

import { GET } from './route'

const taskRow: ProjectTaskRow = {
  id: 'ptsk_1',
  projectId: 'prj_1',
  title: 'Review contract projection',
  description: 'Return TaskDetail from the task detail endpoint.',
  status: 'REVIEW_REQUIRED',
  kind: 'review',
  assigneeAgentId: 'agent_reviewer_1',
  role: 'reviewer',
  acceptanceCriteria: '["TaskDetail parses"]',
  expectedArtifacts: '["route.test.ts"]',
  leaseOwner: null,
  leaseExpiresAt: null,
  version: 3,
  createdAt: 1,
  updatedAt: 2,
  completedAt: null,
}

describe('/api/projects/[id]/tasks/[taskId]', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns a contracted task detail projection', async () => {
    workspace.getProjectWorkspaceTask.mockResolvedValue(taskRow)
    workspace.getProjectWorkspaceTaskDetailSources.mockResolvedValue({
      events: [
        {
          eventOrdinal: 1,
          id: 'pevt_1',
          projectId: 'prj_1',
          taskId: 'ptsk_1',
          type: 'task.review_requested',
          actorType: 'agent',
          actorId: 'agent_reviewer_1',
          idempotencyKey: 'review:ptsk_1',
          payload: {
            taskId: 'ptsk_1',
            type: 'task.review_requested',
            evidence: [{ kind: 'artifact', id: 'artifact_review_packet' }],
          },
          createdAt: 3,
        },
      ],
      artifactProvenance: [
        {
          id: 'apro_1',
          artifactId: 'artifact_review_packet',
          projectId: 'prj_1',
          conversationId: 'conv_1',
          sourceKind: 'agent_tool',
          agentId: 'agent_reviewer_1',
          runId: 'run_1',
          taskId: 'ptsk_1',
          toolInvocationId: null,
          receipt: null,
          createdAt: 3,
        },
      ],
      artifacts: [{ id: 'artifact_review_packet' }],
      run: {
        id: 'run_1',
        conversationId: 'conv_1',
        agentId: 'agent_reviewer_1',
        triggerMessageId: null,
        status: 'complete',
        error: null,
        parentRunId: null,
        usage: null,
        startedAt: 2,
        finishedAt: 3,
      },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/tasks/ptsk_1'), {
      params: Promise.resolve({ id: 'prj_1', taskId: 'ptsk_1' }),
    })

    expect(response.status).toBe(200)
    expect(workspace.getProjectWorkspaceTask).toHaveBeenCalledWith('prj_1', 'ptsk_1')
    expect(workspace.getProjectWorkspaceTaskDetailSources).toHaveBeenCalledWith('prj_1', 'ptsk_1')
    const body = await response.json()
    const taskDetail = TaskDetailSchema.parse(body.taskDetail)
    expect(taskDetail.task).toMatchObject({
      id: 'ptsk_1',
      status: 'REVIEW_REQUIRED',
      acceptanceCriteria: ['TaskDetail parses'],
    })
    expect(taskDetail.artifactIds).toContain('artifact_review_packet')
    expect(taskDetail.runProjection).toMatchObject({ runId: 'run_1', status: 'complete' })
    expect(taskDetail.evidence.map((item) => `${item.kind}:${item.id}`)).toContain('artifact:artifact_review_packet')
  })

  it('returns the contracted not found envelope', async () => {
    workspace.getProjectWorkspaceTask.mockResolvedValue(null)

    const response = await GET(new Request('http://localhost/api/projects/prj_1/tasks/ptsk_missing'), {
      params: Promise.resolve({ id: 'prj_1', taskId: 'ptsk_missing' }),
    })

    expect(response.status).toBe(404)
    expect(ApiErrorEnvelopeSchema.parse(await response.json()).error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Project task not found',
    })
  })
})

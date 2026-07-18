import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  PaacTaskServiceError: class PaacTaskServiceError extends Error {
    constructor(
      message: string,
      public readonly code: string,
    ) {
      super(message)
    }
  },
  createProjectTask: vi.fn(),
  listProjectTasks: vi.fn(),
}))

vi.mock('@/server/paac-task-service', () => service)

import { ApiErrorEnvelopeSchema } from '@/shared/roadmap-domain-contracts'
import type { ProjectTaskRow } from '@/db/schema'

import { GET, POST } from './route'

const taskRow: ProjectTaskRow = {
  id: 'ptsk_1',
  projectId: 'prj_1',
  title: 'Design',
  description: null,
  status: 'READY',
  kind: 'implementation',
  assigneeAgentId: null,
  role: 'developer',
  acceptanceCriteria: '[]',
  expectedArtifacts: '[]',
  leaseOwner: null,
  leaseExpiresAt: null,
  version: 1,
  createdAt: 1,
  updatedAt: 2,
  completedAt: null,
}

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/tasks', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/tasks', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists project tasks', async () => {
    service.listProjectTasks.mockResolvedValue([taskRow])

    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ id: 'prj_1' }) })

    expect(response.status).toBe(200)
    expect(service.listProjectTasks).toHaveBeenCalledWith('prj_1')
    expect(await response.json()).toMatchObject({
      tasks: [taskRow],
      boardItems: [{ id: 'ptsk_1', column: 'ready', nextAction: 'Assign or claim the task for execution.' }],
    })
  })

  it('returns 400 for invalid create body', async () => {
    const response = await POST(jsonRequest({ title: '' }), { params: Promise.resolve({ id: 'prj_1' }) })

    expect(response.status).toBe(400)
    expect(service.createProjectTask).not.toHaveBeenCalled()
    expect(ApiErrorEnvelopeSchema.parse(await response.json()).error.code).toBe('VALIDATION_ERROR')
  })

  it('maps missing projects to the contracted not found envelope', async () => {
    service.createProjectTask.mockRejectedValue(
      new service.PaacTaskServiceError('missing', 'PAAC_TASK_PROJECT_NOT_FOUND'),
    )

    const response = await POST(jsonRequest({ title: 'Implement' }), {
      params: Promise.resolve({ id: 'prj_missing' }),
    })

    expect(response.status).toBe(404)
    expect(ApiErrorEnvelopeSchema.parse(await response.json()).error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'PAAC_TASK_PROJECT_NOT_FOUND',
    })
  })

  it('creates a project task', async () => {
    service.createProjectTask.mockResolvedValue({ id: 'ptsk_1', title: 'Implement' })

    const response = await POST(
      jsonRequest({ title: 'Implement', dependsOnTaskIds: ['ptsk_0'] }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.createProjectTask).toHaveBeenCalledWith({
      projectId: 'prj_1',
      title: 'Implement',
      dependsOnTaskIds: ['ptsk_0'],
    })
    expect(await response.json()).toEqual({ task: { id: 'ptsk_1', title: 'Implement' } })
  })
})

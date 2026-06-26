import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createProjectTask: vi.fn(),
  listProjectTasks: vi.fn(),
}))

vi.mock('@/server/paac-task-service', () => service)

import { GET, POST } from './route'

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
    service.listProjectTasks.mockResolvedValue([{ id: 'ptsk_1', title: 'Design' }])

    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ id: 'prj_1' }) })

    expect(response.status).toBe(200)
    expect(service.listProjectTasks).toHaveBeenCalledWith('prj_1')
    expect(await response.json()).toEqual({ tasks: [{ id: 'ptsk_1', title: 'Design' }] })
  })

  it('returns 400 for invalid create body', async () => {
    const response = await POST(jsonRequest({ title: '' }), { params: Promise.resolve({ id: 'prj_1' }) })

    expect(response.status).toBe(400)
    expect(service.createProjectTask).not.toHaveBeenCalled()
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

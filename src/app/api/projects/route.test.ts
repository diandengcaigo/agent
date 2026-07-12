import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createProject: vi.fn(),
  listProjects: vi.fn(),
}))

vi.mock('@/server/project-service', () => service)

import { GET, POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists projects', async () => {
    service.listProjects.mockResolvedValue([{ id: 'prj_1', name: 'One' }])

    const response = await GET(new Request('http://localhost/api/projects'))

    expect(response.status).toBe(200)
    expect(service.listProjects).toHaveBeenCalledWith(undefined)
    expect(await response.json()).toEqual({ projects: [{ id: 'prj_1', name: 'One' }] })
  })

  it('returns 400 for invalid create body', async () => {
    const response = await POST(jsonRequest({ name: '', goal: '' }))

    expect(response.status).toBe(400)
    expect(service.createProject).not.toHaveBeenCalled()
  })

  it('creates a project', async () => {
    service.createProject.mockResolvedValue({ id: 'prj_1', name: 'Todo', goal: 'Build' })

    const response = await POST(jsonRequest({ name: 'Todo', goal: 'Build', autonomyLevel: 1 }))

    expect(response.status).toBe(201)
    expect(service.createProject).toHaveBeenCalledWith({
      name: 'Todo',
      goal: 'Build',
      autonomyLevel: 1,
      ownerId: undefined,
    })
    expect(await response.json()).toEqual({ project: { id: 'prj_1', name: 'Todo', goal: 'Build' } })
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => {
  class ProjectServiceError extends Error {
    constructor(
      message: string,
      public readonly code: string,
    ) {
      super(message)
    }
  }
  return {
    ProjectServiceError,
    getProject: vi.fn(),
    updateProject: vi.fn(),
  }
})

vi.mock('@/server/project-service', () => service)

import { GET, PATCH } from './route'

function ctx(id = 'prj_1') {
  return { params: Promise.resolve({ id }) }
}

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/:id', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when project is missing', async () => {
    service.getProject.mockResolvedValue(undefined)

    const response = await GET(new Request('http://localhost/api/projects/prj_1'), ctx())

    expect(response.status).toBe(404)
  })

  it('returns 400 for invalid patch body', async () => {
    const response = await PATCH(jsonRequest({ name: 'No version' }), ctx())

    expect(response.status).toBe(400)
    expect(service.updateProject).not.toHaveBeenCalled()
  })

  it('maps stale updates to 409', async () => {
    service.updateProject.mockRejectedValue(
      new service.ProjectServiceError('PROJECT_VERSION_CONFLICT', 'PROJECT_VERSION_CONFLICT'),
    )

    const response = await PATCH(jsonRequest({ expectedVersion: 1, name: 'Updated' }), ctx())

    expect(response.status).toBe(409)
    expect((await response.json()).code).toBe('PROJECT_VERSION_CONFLICT')
  })

  it('returns 400 for invalid project input', async () => {
    service.updateProject.mockRejectedValue(
      new service.ProjectServiceError('PROJECT_INVALID_INPUT', 'PROJECT_INVALID_INPUT'),
    )

    const response = await PATCH(jsonRequest({ expectedVersion: 1, name: 'Updated' }), ctx())

    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe('PROJECT_INVALID_INPUT')
  })
})

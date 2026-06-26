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
    transitionProject: vi.fn(),
  }
})

vi.mock('@/server/project-service', () => service)

import { POST } from './route'

function ctx(id = 'prj_1') {
  return { params: Promise.resolve({ id }) }
}

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/transitions', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/:id/transitions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 400 for invalid status', async () => {
    const response = await POST(jsonRequest({ expectedVersion: 1, status: 'DONE' }), ctx())

    expect(response.status).toBe(400)
    expect(service.transitionProject).not.toHaveBeenCalled()
  })

  it('maps illegal transitions to 400', async () => {
    service.transitionProject.mockRejectedValue(
      new service.ProjectServiceError('PROJECT_INVALID_TRANSITION', 'PROJECT_INVALID_TRANSITION'),
    )

    const response = await POST(jsonRequest({ expectedVersion: 1, status: 'COMPLETED' }), ctx())

    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe('PROJECT_INVALID_TRANSITION')
  })
})

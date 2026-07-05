import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createGoldenPathProject: vi.fn(),
}))

vi.mock('@/server/golden-path-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/golden-path', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/golden-path', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('creates a seeded project template', async () => {
    service.createGoldenPathProject.mockResolvedValue({ project: { id: 'prj_seed' } })

    const response = await POST(jsonRequest({ name: 'Todo Web App', createdBy: 'local-user' }))

    expect(response.status).toBe(201)
    expect(service.createGoldenPathProject).toHaveBeenCalledWith({
      name: 'Todo Web App',
      createdBy: 'local-user',
    })
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createProjectReleaseManifest: vi.fn(),
  listProjectReleaseManifests: vi.fn(),
}))

vi.mock('@/server/artifact-provenance-service', () => service)

import { GET, POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/artifacts/release-manifests', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/artifacts/release-manifests', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists release manifests', async () => {
    service.listProjectReleaseManifests.mockResolvedValue([{ id: 'prlm_1', title: 'release' }])

    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ id: 'prj_1' }) })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ manifests: [{ id: 'prlm_1', title: 'release' }] })
  })

  it('creates a release manifest', async () => {
    service.createProjectReleaseManifest.mockResolvedValue({ id: 'prlm_1', title: 'release' })

    const response = await POST(
      jsonRequest({ title: 'release', createdBy: 'local-user' }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.createProjectReleaseManifest).toHaveBeenCalledWith({
      projectId: 'prj_1',
      title: 'release',
      summary: null,
      createdBy: 'local-user',
    })
  })
})

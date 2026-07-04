import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  runPaacReleaseRun: vi.fn(),
}))

vi.mock('@/server/paac-release-run', () => service)

import { GET } from './route'

describe('/api/projects/[id]/release-run', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns a release run', async () => {
    service.runPaacReleaseRun.mockResolvedValue({
      id: 'paac:prj_1:release',
      projectId: 'prj_1',
      projectName: 'Project',
      releaseId: 'paac:prj_1:release',
      deploymentProfile: 'enterprise',
      passed: true,
      summary: 'ok',
      generatedAt: 1,
      checks: [],
      acceptanceRun: { projectId: 'prj_1', projectName: 'Project', passed: true, summary: 'ok', checks: [] },
      dossierRun: { projectId: 'prj_1', projectName: 'Project', passed: true, summary: 'ok', checks: [] },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/release-run'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(service.runPaacReleaseRun).toHaveBeenCalledWith({
      projectId: 'prj_1',
      releaseId: 'paac:prj_1:release',
      deploymentProfile: 'enterprise',
    })
  })

  it('maps missing project errors to 404 and internal errors to 500', async () => {
    service.runPaacReleaseRun.mockRejectedValueOnce(new Error('PAAC project not found: prj_1'))

    const notFoundResponse = await GET(new Request('http://localhost/api/projects/prj_1/release-run'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(notFoundResponse.status).toBe(404)

    service.runPaacReleaseRun.mockRejectedValueOnce(new Error('unexpected failure'))

    const errorResponse = await GET(new Request('http://localhost/api/projects/prj_1/release-run'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(errorResponse.status).toBe(500)
  })
})

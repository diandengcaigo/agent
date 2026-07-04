import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  runPaacQualificationService: vi.fn(),
}))

vi.mock('@/server/paac-qualification-service', () => service)

import { GET } from './route'

beforeEach(() => {
  service.runPaacQualificationService.mockReset()
})

describe('/api/projects/[id]/qualification-service', () => {
  it('returns the qualification service run', async () => {
    service.runPaacQualificationService.mockResolvedValue({
      id: 'rel-1:proj-1:qualification',
      projectId: 'proj-1',
      projectName: 'Demo Project',
      releaseId: 'rel-1',
      deploymentProfile: 'enterprise',
      qualified: true,
      status: 'pass',
      current: 'Qualification passed for Demo Project.',
      summary: 'PAAC qualification service passed for Demo Project.',
      generatedAt: 123,
      checks: [],
      evidenceBundle: [],
      acceptanceRun: {},
      dossierRun: {},
      providerSmokeMatrix: {},
    })

    const response = await GET(new Request('http://localhost/api/projects/proj-1/qualification-service'), {
      params: Promise.resolve({ id: 'proj-1' }),
    })
    const body = (await response.json()) as { run: { projectId: string; qualified: boolean } }

    expect(response.status).toBe(200)
    expect(body.run.projectId).toBe('proj-1')
    expect(body.run.qualified).toBe(true)
  })
})

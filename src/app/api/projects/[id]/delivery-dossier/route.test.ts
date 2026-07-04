import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  runPaacDeliveryDossier: vi.fn(),
}))

vi.mock('@/server/paac-delivery-dossier', () => service)

import { GET } from './route'

describe('/api/projects/[id]/delivery-dossier', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns a delivery dossier run', async () => {
    service.runPaacDeliveryDossier.mockResolvedValue({
      id: 'paac:prj_1:delivery',
      projectId: 'prj_1',
      projectName: 'Project',
      releaseId: 'paac:prj_1:delivery',
      deploymentProfile: 'enterprise',
      passed: true,
      summary: 'ok',
      generatedAt: 1,
      checks: [],
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/delivery-dossier'), {
      params: Promise.resolve({ id: 'prj_1' }),
    } as never)

    expect(response.status).toBe(200)
    expect(service.runPaacDeliveryDossier).toHaveBeenCalledWith({
      projectId: 'prj_1',
      releaseId: 'v6.1',
      deploymentProfile: 'team',
    })
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createServiceCatalogBinding: vi.fn(),
  createServiceCatalogEntry: vi.fn(),
  getServiceCatalogSummary: vi.fn(),
}))

const projectService = vi.hoisted(() => ({
  getProject: vi.fn(),
}))

vi.mock('@/server/service-catalog-service', () => service)
vi.mock('@/server/project-service', () => projectService)

import { GET, POST } from './route'

beforeEach(() => {
  vi.resetAllMocks()
  projectService.getProject.mockResolvedValue({ id: 'prj_1', name: 'Project 1' })
})

describe('/api/projects/[id]/service-catalog', () => {
  it('returns the service catalog summary', async () => {
    service.getServiceCatalogSummary.mockResolvedValue({
      projectId: 'prj_1',
      status: 'READY',
      reason: null,
      totalServices: 1,
      totalBindings: 1,
      blockedBindings: 0,
      deprecatedServices: 0,
      services: [],
      bindings: [],
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/service-catalog') as never, {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(service.getServiceCatalogSummary).toHaveBeenCalledWith('prj_1')
  })

  it('creates service entries and bindings', async () => {
    service.createServiceCatalogEntry.mockResolvedValue({ id: 'svc_1' })
    service.createServiceCatalogBinding.mockResolvedValue({ id: 'scb_1' })

    const entryResponse = await POST(
      new Request('http://localhost/api/projects/prj_1/service-catalog', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'service',
          serviceName: 'Orders',
          owningTeam: 'Platform',
          contractVersion: 'v1',
          compatibilityWindow: '1.x',
          sloMs: 1000,
          availabilityTargetBps: 9999,
          contractSummary: 'Orders service',
          consumerTeams: [],
        }),
      }) as never,
      { params: Promise.resolve({ id: 'prj_1' }) },
    )
    expect(entryResponse.status).toBe(201)
    expect(service.createServiceCatalogEntry).toHaveBeenCalled()

    const bindingResponse = await POST(
      new Request('http://localhost/api/projects/prj_1/service-catalog', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'binding',
          providerServiceId: 'svc_1',
          consumerProjectId: 'prj_2',
          consumerTeam: 'Payments',
          requiredVersion: 'v1',
          requiredCompatibilityWindow: '1.x',
        }),
      }) as never,
      { params: Promise.resolve({ id: 'prj_1' }) },
    )
    expect(bindingResponse.status).toBe(201)
    expect(service.createServiceCatalogBinding).toHaveBeenCalled()
  })
})

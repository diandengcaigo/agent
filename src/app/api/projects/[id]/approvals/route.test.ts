import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createProjectApproval: vi.fn(),
  listProjectApprovals: vi.fn(),
}))

vi.mock('@/server/paac-approval-service', () => service)

import { GET, POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/projects/prj_1/approvals', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/approvals', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists project approvals', async () => {
    service.listProjectApprovals.mockResolvedValue([{ id: 'papr_1', status: 'REQUESTED' }])

    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ id: 'prj_1' }) })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ approvals: [{ id: 'papr_1', status: 'REQUESTED' }] })
  })

  it('creates an approval request', async () => {
    service.createProjectApproval.mockResolvedValue({ id: 'papr_1', status: 'REQUESTED' })

    const response = await POST(
      jsonRequest({ riskLevel: 'high', request: { action: 'write_file' } }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.createProjectApproval).toHaveBeenCalledWith({
      projectId: 'prj_1',
      riskLevel: 'high',
      request: { action: 'write_file' },
    })
  })
})

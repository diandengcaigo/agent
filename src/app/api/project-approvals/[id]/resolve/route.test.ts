import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  PaacApprovalServiceError: class PaacApprovalServiceError extends Error {
    constructor(
      message: string,
      public readonly code: string,
    ) {
      super(message)
    }
  },
  resolveProjectApproval: vi.fn(),
}))

vi.mock('@/server/paac-approval-service', () => service)

import { POST } from './route'

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/project-approvals/papr_1/resolve', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/project-approvals/[id]/resolve', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('resolves an approval', async () => {
    service.resolveProjectApproval.mockResolvedValue({ id: 'papr_1', status: 'APPROVED' })

    const response = await POST(
      jsonRequest({ expectedVersion: 1, status: 'APPROVED', resolvedBy: 'user' }),
      { params: Promise.resolve({ id: 'papr_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.resolveProjectApproval).toHaveBeenCalledWith('papr_1', {
      expectedVersion: 1,
      status: 'APPROVED',
      resolvedBy: 'user',
    })
  })

  it('maps stale versions to 409', async () => {
    service.resolveProjectApproval.mockRejectedValue(
      new service.PaacApprovalServiceError('stale', 'PAAC_APPROVAL_VERSION_CONFLICT'),
    )

    const response = await POST(
      jsonRequest({ expectedVersion: 1, status: 'APPROVED', resolvedBy: 'user' }),
      { params: Promise.resolve({ id: 'papr_1' }) },
    )

    expect(response.status).toBe(409)
  })
})

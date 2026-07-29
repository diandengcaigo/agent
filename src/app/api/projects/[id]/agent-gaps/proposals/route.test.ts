import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  proposeProjectAgentGapDraft: vi.fn(),
  ProjectCapabilityServiceError: class extends Error {
    code: 'PROJECT_NOT_FOUND' | 'AGENT_GAP_NOT_FOUND' | 'AGENT_GAP_BLOCKED'
    constructor(message: string, code: 'PROJECT_NOT_FOUND' | 'AGENT_GAP_NOT_FOUND' | 'AGENT_GAP_BLOCKED') {
      super(message)
      this.code = code
    }
  },
}))

vi.mock('@/server/project-capability-service', () => service)

import { AgentDraftRecordSchema } from '@/shared/roadmap-domain-contracts'

import { POST } from './route'

describe('/api/projects/[id]/agent-gaps/proposals', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns a generated proposal draft for a valid gap', async () => {
    service.proposeProjectAgentGapDraft.mockResolvedValue({
      id: 'agent-gap:task_1',
      source: 'queue_gap',
      requestedCapability: '代码实现',
      proposedAgentName: '代码工程师',
      roleBoundary: 'Focus on developer work for "Build API".',
      requiredTools: ['fs_read', 'fs_write', 'bash'],
      requiredMemoryScopes: ['project'],
      fitScore: 91,
      fitBand: 'ready',
      fitReasons: ['Requested capability matches the draft.'],
      approvalState: 'draft',
      reviewApprovalId: null,
      reviewApprovalStatus: null,
      createdAt: 2,
    })

    const response = await POST(
      new Request('http://localhost/api/projects/prj_1/agent-gaps/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'agent-gap:task_1',
          source: 'queue_gap',
          requestedCapability: '代码实现',
          proposedAgentName: '代码工程师',
          roleBoundary: 'Focus on developer work for "Build API".',
          requiredTools: ['fs_read', 'fs_write', 'bash'],
          requiredMemoryScopes: ['project'],
          fitScore: 91,
          fitBand: 'ready',
          fitReasons: ['Requested capability matches the draft.'],
          approvalState: 'needs_user_approval',
          reviewApprovalId: null,
          reviewApprovalStatus: null,
          createdAt: 1,
        }),
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.proposeProjectAgentGapDraft).toHaveBeenCalledWith(
      'prj_1',
      expect.objectContaining({ id: 'agent-gap:task_1', requestedCapability: '代码实现' }),
    )
    const body = await response.json()
    expect(AgentDraftRecordSchema.parse(body.proposal)).toMatchObject({ approvalState: 'draft' })
  })

  it('rejects invalid payloads', async () => {
    const response = await POST(
      new Request('http://localhost/api/projects/prj_1/agent-gaps/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'broken' }),
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(400)
  })

  it('maps stale or missing gaps to 409', async () => {
    service.proposeProjectAgentGapDraft.mockRejectedValue(
      new service.ProjectCapabilityServiceError('Agent gap proposal not found for project prj_1', 'AGENT_GAP_NOT_FOUND'),
    )

    const response = await POST(
      new Request('http://localhost/api/projects/prj_1/agent-gaps/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'agent-gap:task_1',
          source: 'queue_gap',
          requestedCapability: '代码实现',
          proposedAgentName: '代码工程师',
          roleBoundary: 'Focus on developer work for "Build API".',
          requiredTools: ['fs_read', 'fs_write', 'bash'],
          requiredMemoryScopes: ['project'],
          fitScore: 91,
          fitBand: 'ready',
          fitReasons: ['Requested capability matches the draft.'],
          approvalState: 'needs_user_approval',
          reviewApprovalId: null,
          reviewApprovalStatus: null,
          createdAt: 1,
        }),
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(409)
  })

  it('rejects blocked proposals', async () => {
    service.proposeProjectAgentGapDraft.mockRejectedValue(
      new service.ProjectCapabilityServiceError('Agent gap proposal is blocked for project prj_1', 'AGENT_GAP_BLOCKED'),
    )

    const response = await POST(
      new Request('http://localhost/api/projects/prj_1/agent-gaps/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'agent-gap:task_2',
          source: 'queue_gap',
          requestedCapability: '代码实现',
          proposedAgentName: '代码工程师',
          roleBoundary: 'Focus on developer work for "Check something".',
          requiredTools: ['read_artifact'],
          requiredMemoryScopes: ['project'],
          fitScore: 41,
          fitBand: 'blocked',
          fitReasons: ['Task description is too thin.'],
          approvalState: 'needs_user_approval',
          reviewApprovalId: null,
          reviewApprovalStatus: null,
          createdAt: 1,
        }),
      }),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(409)
  })
})

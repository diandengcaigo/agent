import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createAgentLifecycleSubject: vi.fn(),
  getAgentLifecycleSummary: vi.fn(),
  transitionAgentLifecycleSubject: vi.fn(),
}))

vi.mock('@/server/agent-lifecycle-service', () => service)

import { GET, PATCH, POST } from './route'

beforeEach(() => {
  service.createAgentLifecycleSubject.mockReset()
  service.getAgentLifecycleSummary.mockReset()
  service.transitionAgentLifecycleSubject.mockReset()
})

describe('/api/paac/agent-lifecycle', () => {
  it('returns the lifecycle summary', async () => {
    service.getAgentLifecycleSummary.mockResolvedValue({
      subjects: [],
      events: [],
      totals: {
        subjects: 0,
        events: 0,
        byType: { definition: 0, version: 0, instance: 0, team: 0 },
        byStatus: { draft: 0, active: 0, draining: 0, terminated: 0, retired: 0 },
      },
    })

    const response = await GET(new NextRequest('http://localhost/api/paac/agent-lifecycle'))
    const body = (await response.json()) as { totals: { subjects: number } }

    expect(response.status).toBe(200)
    expect(body.totals.subjects).toBe(0)
    expect(service.getAgentLifecycleSummary).toHaveBeenCalledWith(undefined)
  })

  it('creates a lifecycle subject', async () => {
    service.createAgentLifecycleSubject.mockResolvedValue({
      id: 'alc_1',
      subjectType: 'definition',
      name: 'Core Agent',
    })

    const response = await POST(
      new NextRequest('http://localhost/api/paac/agent-lifecycle', {
        method: 'POST',
        body: JSON.stringify({
          subjectType: 'definition',
          name: 'Core Agent',
          ownerId: 'owner-1',
        }),
      }),
    )
    const body = (await response.json()) as { subject: { id: string } }

    expect(response.status).toBe(201)
    expect(body.subject.id).toBe('alc_1')
    expect(service.createAgentLifecycleSubject).toHaveBeenCalledWith(expect.objectContaining({
      subjectType: 'definition',
      name: 'Core Agent',
      ownerId: 'owner-1',
    }))
  })

  it('transitions a lifecycle subject', async () => {
    service.transitionAgentLifecycleSubject.mockResolvedValue({
      id: 'alc_1',
      subjectType: 'instance',
      name: 'Core Agent Instance',
      status: 'terminated',
    })

    const response = await PATCH(
      new NextRequest('http://localhost/api/paac/agent-lifecycle', {
        method: 'PATCH',
        body: JSON.stringify({
          subjectId: 'alc_1',
          nextStatus: 'terminated',
          actorId: 'owner-1',
          reason: 'done',
        }),
      }),
    )
    const body = (await response.json()) as { subject: { status: string } }

    expect(response.status).toBe(200)
    expect(body.subject.status).toBe('terminated')
    expect(service.transitionAgentLifecycleSubject).toHaveBeenCalledWith(expect.objectContaining({
      subjectId: 'alc_1',
      nextStatus: 'terminated',
      actorId: 'owner-1',
      reason: 'done',
    }))
  })
})


import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getProjectCapabilityIndex: vi.fn(),
}))

vi.mock('@/server/project-capability-service', () => service)

import { CapabilityCardSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/projects/[id]/capabilities', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns contracted capability index cards', async () => {
    service.getProjectCapabilityIndex.mockResolvedValue({
      cards: [
        {
          id: 'tool:fs_read',
          name: 'fs_read',
          capabilityType: 'tool',
          description: 'Read files.',
          stableInputs: ['path'],
          clearOutputs: ['content'],
          recurrenceEvidence: [],
          confidence: 'high',
          validation: 'read-only tool',
        },
      ],
      sourceSummary: { toolCount: 1, invocationCount: 0, draftCount: 0 },
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/capabilities'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(service.getProjectCapabilityIndex).toHaveBeenCalledWith('prj_1')
    const body = await response.json()
    expect(CapabilityCardSchema.parse(body.capabilityIndex.cards[0])).toMatchObject({
      id: 'tool:fs_read',
      capabilityType: 'tool',
    })
  })
})

import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  instantiateTeamTemplate: vi.fn(),
  listTeamTemplates: vi.fn(),
}))

vi.mock('@/server/team-template-registry', () => service)

import { GET, POST } from './route'

beforeEach(() => {
  service.instantiateTeamTemplate.mockReset()
  service.listTeamTemplates.mockReset()
})

describe('/api/paac/team-templates', () => {
  it('returns team templates', async () => {
    service.listTeamTemplates.mockReturnValue([
      {
        id: 'metagpt-golden-path',
        name: 'MetaGPT Golden Path',
        description: 'Template',
        ownerId: 'paac-platform',
        recommendedAgentIds: ['ag_orchestrator'],
        workflowStages: ['intake'],
        outcomeContract: 'Outcome',
        readinessRequirement: 'Ready',
      },
    ])

    const response = await GET()
    const body = (await response.json()) as { templates: Array<{ id: string }> }

    expect(response.status).toBe(200)
    expect(body.templates).toHaveLength(1)
    expect(service.listTeamTemplates).toHaveBeenCalledOnce()
  })

  it('instantiates a team template', async () => {
    service.instantiateTeamTemplate.mockResolvedValue({
      template: { id: 'metagpt-golden-path', name: 'MetaGPT Golden Path' },
      subject: { id: 'alc_1', name: 'Release Team' },
    })

    const response = await POST(
      new NextRequest('http://localhost/api/paac/team-templates', {
        method: 'POST',
        body: JSON.stringify({
          templateId: 'metagpt-golden-path',
          teamName: 'Release Team',
          ownerId: 'owner-1',
        }),
      }),
    )
    const body = (await response.json()) as { subject: { id: string } }

    expect(response.status).toBe(201)
    expect(body.subject.id).toBe('alc_1')
    expect(service.instantiateTeamTemplate).toHaveBeenCalledWith(expect.objectContaining({
      templateId: 'metagpt-golden-path',
      teamName: 'Release Team',
      ownerId: 'owner-1',
    }))
  })
})

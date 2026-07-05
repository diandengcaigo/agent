import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createAgentLifecycleSubject: vi.fn(),
}))

vi.mock('./agent-lifecycle-service', () => service)

import { getTeamTemplate, instantiateTeamTemplate, listTeamTemplates } from './team-template-registry'

beforeEach(() => {
  service.createAgentLifecycleSubject.mockReset()
})

describe('team-template-registry', () => {
  it('lists stable team templates', () => {
    const templates = listTeamTemplates()
    expect(templates.length).toBeGreaterThan(0)
    expect(getTeamTemplate(templates[0].id)).toEqual(templates[0])
  })

  it('instantiates a team template with bundle metadata', async () => {
    service.createAgentLifecycleSubject.mockResolvedValue({
      id: 'alc_1',
      subjectType: 'team',
      name: 'Release Team',
    })

    const result = await instantiateTeamTemplate({
      templateId: 'metagpt-golden-path',
      teamName: 'Release Team',
      ownerId: 'owner-1',
    })

    expect(result.subject.id).toBe('alc_1')
    expect(service.createAgentLifecycleSubject).toHaveBeenCalledWith(expect.objectContaining({
      subjectType: 'team',
      name: 'Release Team',
      ownerId: 'owner-1',
      stateTransferBundle: expect.objectContaining({
        kind: 'team_template_instance',
        templateId: 'metagpt-golden-path',
      }),
    }))
  })
})

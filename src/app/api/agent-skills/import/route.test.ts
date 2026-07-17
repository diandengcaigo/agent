import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const dbMocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
}))

const skillServiceMocks = vi.hoisted(() => ({
  upsertSkill: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    query: {
      agentSkills: {
        findFirst: dbMocks.findFirst,
      },
    },
  },
  schema: {
    agentSkills: {
      name: 'name',
    },
  },
}))

vi.mock('@/server/skill-service', () => skillServiceMocks)

import { POST } from './route'

describe('/api/agent-skills/import', () => {
  afterEach(() => {
    dbMocks.findFirst.mockReset()
    skillServiceMocks.upsertSkill.mockReset()
  })

  it('rejects viewer mutations before import', async () => {
    const response = await POST(
      new Request('http://localhost/api/agent-skills/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-skill', 'x-org-role': 'viewer' },
        body: JSON.stringify({
          skills: [
            {
              name: 'skill-one',
              content: 'guide',
            },
          ],
        }),
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(403)
    expect(skillServiceMocks.upsertSkill).not.toHaveBeenCalled()
  })

  it('rejects external sources by default', async () => {
    const response = await POST(
      new Request('http://localhost/api/agent-skills/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-skill', 'x-org-role': 'admin' },
        body: JSON.stringify({
          sourceType: 'external',
          sourceRef: 'https://example.invalid/skills.json',
          skills: [
            {
              name: 'skill-one',
              content: 'guide',
            },
          ],
        }),
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(400)
    expect(skillServiceMocks.upsertSkill).not.toHaveBeenCalled()
  })

  it('imports a skill bundle with governance metadata', async () => {
    dbMocks.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null)
    skillServiceMocks.upsertSkill.mockResolvedValueOnce({ id: 'skill-a' }).mockResolvedValueOnce({ id: 'skill-b' })

    const response = await POST(
      new Request('http://localhost/api/agent-skills/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-skill', 'x-org-role': 'admin' },
        body: JSON.stringify({
          skills: [
            {
              name: 'skill-one',
              content: 'guide-1',
            },
            {
              name: 'skill-two',
              content: 'guide-2',
            },
          ],
        }),
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(201)
    const body = (await response.json()) as {
      summary: { created: number }
      governance: { capabilityFamily: string; compatibility: { status: string } }
    }
    expect(body.summary.created).toBe(2)
    expect(body.governance.capabilityFamily).toBe('skill')
    expect(body.governance.compatibility.status).toBe('PASS')
  })
})

import { describe, expect, it } from 'vitest'
import type { NextRequest } from 'next/server'

import { POST } from './route'

describe('/api/agent-skills/import/validate', () => {
  it('returns a shared governance matrix for a skill bundle', async () => {
    const response = await POST(
      new Request('http://localhost/api/agent-skills/import/validate', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-org-id': 'org-skill', 'x-org-role': 'admin' },
        body: JSON.stringify({
          skills: [
            {
              name: 'skill-one',
              content: 'guide-1',
            },
          ],
        }),
      }) as unknown as NextRequest,
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      governance: { capabilityFamily: string; compatibility: { status: string }; sourceRefs: string[] }
    }
    expect(body.governance.capabilityFamily).toBe('skill')
    expect(body.governance.compatibility.status).toBe('PASS')
    expect(body.governance.sourceRefs).toEqual(['skill:skill-one'])
  })
})

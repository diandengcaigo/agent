import { describe, expect, it } from 'vitest'
import type { NextRequest } from 'next/server'

import { GET } from './route'

function request(kind: string) {
  return new Request(`http://localhost/api/deployments/dep_1/download/${kind}`) as unknown as NextRequest
}

describe('/api/deployments/:id/download/:kind', () => {
  it('returns 400 for unsupported download kinds', async () => {
    const response = await GET(request('archive'), {
      params: Promise.resolve({ id: 'dep_1', kind: 'archive' }),
    })

    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe('Invalid download kind')
  })

  it('returns 404 when the deployment does not exist', async () => {
    const response = await GET(request('source'), {
      params: Promise.resolve({ id: 'dep_missing', kind: 'source' }),
    })

    expect(response.status).toBe(404)
    expect((await response.json()).error).toBe('Deployment not found')
  })
})

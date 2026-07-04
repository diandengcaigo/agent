import { describe, expect, it } from 'vitest'

import { GET } from './route'

describe('/api/paac/execution-layer', () => {
  it('returns execution layer readiness evidence', async () => {
    const response = await GET()
    const body = (await response.json()) as {
      workerRouterReady: boolean
      workspaceManagerReady: boolean
      recoveryPathReady: boolean
      executionLayerReady: boolean
    }

    expect(response.status).toBe(200)
    expect(body.workerRouterReady).toBe(true)
    expect(body.workspaceManagerReady).toBe(true)
    expect(body.recoveryPathReady).toBe(true)
    expect(body.executionLayerReady).toBe(true)
  })
})

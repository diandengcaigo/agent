import type { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

import { POST as previewPost } from './preview/route'
import { POST as confirmPost } from './confirm/route'

const serviceMocks = vi.hoisted(() => ({
  unpackArchive: vi.fn(),
  previewImport: vi.fn(),
  executeImport: vi.fn(),
}))

vi.mock('@/server/instance-import-service', () => ({
  unpackArchive: serviceMocks.unpackArchive,
  previewImport: serviceMocks.previewImport,
  executeImport: serviceMocks.executeImport,
}))

describe('instance import routes', () => {
  it('uses the preview token to confirm the same pending package', async () => {
    const pkg = { manifest: { version: 1 }, agents: [] }
    serviceMocks.unpackArchive.mockReturnValue(pkg)
    serviceMocks.previewImport.mockResolvedValue({ manifest: pkg.manifest, conflictCount: 0 })
    serviceMocks.executeImport.mockResolvedValue({ imported: { agents: 1 }, skipped: 0, errors: [] })

    const formData = new FormData()
    formData.set('file', new File(['archive'], 'test.agenthub-instance.gz'))

    const previewResponse = await previewPost(new Request('http://test/import/preview', {
      method: 'POST',
      body: formData,
    }) as NextRequest)
    const previewPayload = await previewResponse.json()

    const confirmResponse = await confirmPost(new Request('http://test/import/confirm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        token: previewPayload.token,
        resolutions: [{ id: 'ag_1', type: 'agent', strategy: 'overwrite' }],
      }),
    }) as NextRequest)
    const confirmPayload = await confirmResponse.json()

    expect(confirmResponse.status).toBe(200)
    expect(confirmPayload).toEqual({ imported: { agents: 1 }, skipped: 0, errors: [] })
    expect(serviceMocks.executeImport).toHaveBeenCalledWith(pkg, [
      { id: 'ag_1', type: 'agent', strategy: 'overwrite' },
    ])
  })
})

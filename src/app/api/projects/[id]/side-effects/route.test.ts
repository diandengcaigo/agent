import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  getProjectSideEffectLedgerSummary: vi.fn(),
  recoverProjectSideEffect: vi.fn(),
}))

vi.mock('@/server/project-side-effect-ledger', () => service)

import { GET, POST } from './route'

beforeEach(() => {
  service.getProjectSideEffectLedgerSummary.mockReset()
  service.recoverProjectSideEffect.mockReset()
})

describe('/api/projects/[id]/side-effects', () => {
  it('returns the project side-effect ledger summary', async () => {
    service.getProjectSideEffectLedgerSummary.mockResolvedValue({
      projectId: 'prj_1',
      projectName: 'Project',
      conversationId: 'conv_1',
      runId: 'run_1',
      status: 'warn',
      current: '1 recoverable file write(s) remain for this project conversation.',
      controls: [],
      evidence: [],
      sideEffectSummary: { total: 1, pending: 0, applied: 1, rejected: 0, failed: 0, compensated: 0, aborted: 0, recoverable: 1 },
      sideEffects: [],
      recoverableSideEffects: [],
      affectedFiles: [],
    })

    const response = await GET(new NextRequest('http://localhost/api/projects/prj_1/side-effects'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(service.getProjectSideEffectLedgerSummary).toHaveBeenCalledWith('prj_1')
  })

  it('compensates a project side effect', async () => {
    service.recoverProjectSideEffect.mockResolvedValue({
      sideEffect: { id: 'sfx_1', state: 'compensated' },
      summary: { projectId: 'prj_1', recoverableSideEffects: [] },
    })

    const response = await POST(
      new NextRequest('http://localhost/api/projects/prj_1/side-effects', {
        method: 'POST',
        body: JSON.stringify({ effectId: 'sfx_1', reason: 'rollback' }),
      }),
      {
        params: Promise.resolve({ id: 'prj_1' }),
      },
    )

    expect(response.status).toBe(200)
    expect(service.recoverProjectSideEffect).toHaveBeenCalledWith('prj_1', 'sfx_1', 'rollback')
  })
})

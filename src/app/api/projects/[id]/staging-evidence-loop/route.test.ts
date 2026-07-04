import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  runPaacStagingEvidenceLoop: vi.fn(),
}))

vi.mock('@/server/paac-staging-evidence-loop', () => service)

import { GET } from './route'

beforeEach(() => {
  service.runPaacStagingEvidenceLoop.mockReset()
})

describe('/api/projects/[id]/staging-evidence-loop', () => {
  it('returns the staging evidence loop run', async () => {
    service.runPaacStagingEvidenceLoop.mockResolvedValue({
      id: 'rel-1:proj-1:staging-evidence',
      projectId: 'proj-1',
      projectName: 'Demo Project',
      releaseId: 'rel-1',
      deploymentProfile: 'enterprise',
      readyToExecute: true,
      status: 'pass',
      current: 'ready',
      summary: 'staging loop ready',
      generatedAt: 123,
      checks: [],
      recordTemplate: [],
      evidenceBundle: [],
      qualificationRun: {},
      providerSmokeMatrix: {},
    })

    const response = await GET(
      new Request('http://localhost/api/projects/proj-1/staging-evidence-loop?stagingUrl=https://staging.example.com'),
      { params: Promise.resolve({ id: 'proj-1' }) },
    )
    const body = (await response.json()) as { run: { projectId: string; readyToExecute: boolean } }

    expect(response.status).toBe(200)
    expect(body.run.projectId).toBe('proj-1')
    expect(body.run.readyToExecute).toBe(true)
  })
})

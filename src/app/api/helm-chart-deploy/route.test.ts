import { describe, expect, it, vi } from 'vitest'

const summary = {
  chartScaffoldReady: true,
  renderPathReady: true,
  deployPathReady: true,
  releaseFlowReady: true,
  status: 'pass' as const,
  current: 'Helm chart packaging boundary is sealed.',
  controls: ['helm lint charts/agenthub'],
  evidence: ['charts/agenthub/Chart.yaml'],
  checks: [],
}

vi.mock('@/server/helm-chart', () => ({
  buildHelmChartDeploySummary: () => summary,
}))

import { GET } from './route'

describe('/api/helm-chart-deploy', () => {
  it('returns the helm deploy summary', async () => {
    const response = await GET()

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(summary)
  })
})

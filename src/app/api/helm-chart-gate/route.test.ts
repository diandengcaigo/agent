import { describe, expect, it, vi } from 'vitest'

const summary = {
  chartScaffoldReady: true,
  templateScaffoldReady: true,
  helmCliReady: true,
  renderPathReady: true,
  deployPathReady: true,
  totalSignals: 5,
  passedSignals: 5,
  failedSignals: 0,
  checks: [],
  evidence: ['charts/agenthub/Chart.yaml'],
}

vi.mock('@/server/helm-chart', () => ({
  buildHelmChartGateSummary: () => summary,
}))

import { GET } from './route'

describe('/api/helm-chart-gate', () => {
  it('returns the helm gate summary', async () => {
    const response = await GET()

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(summary)
  })
})

import { afterEach, describe, expect, it } from 'vitest'

import { costMeter } from './cost-meter'
import { CostAttributionV2 } from './cost-attribution-v2'

describe('cost attribution v2', () => {
  afterEach(() => {
    costMeter.clear()
  })

  it('builds attribution reports from live cost meter records', async () => {
    const now = Date.now()
    const from = new Date(now - 1_000).toISOString()
    const to = new Date(now + 1_000).toISOString()

    costMeter.recordUsage('tenant-a', 'project-a', 'agent-a', 'llm', 10, 1.25)
    costMeter.recordUsage('tenant-a', 'project-a', 'agent-a', 'storage', 3, 0.75)

    const service = new CostAttributionV2()
    const report = await service.attributionReport('tenant-a', from, to)

    expect(report.dimension).toBe('org')
    expect(report.count).toBe(2)
    expect(report.totalCost).toBe(2)
    expect(report.items).toHaveLength(2)
    expect(report.items[0]?.currency).toBe('USD')
  })

  it('returns empty reports for unsupported dimensions', async () => {
    const service = new CostAttributionV2()
    const report = await service.attributionByModel('gpt-4o', new Date(0).toISOString(), new Date().toISOString())

    expect(report.count).toBe(0)
    expect(report.totalCost).toBe(0)
  })
})

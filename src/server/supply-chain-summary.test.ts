import { describe, expect, it } from 'vitest'

import { getSupplyChainSummary } from './supply-chain-summary'

describe('supply-chain-summary', () => {
  it('summarizes local supply chain controls from package metadata', () => {
    const summary = getSupplyChainSummary()

    expect(summary.packageName).toBeDefined()
    expect(summary.lockfilePresent).toBe(true)
    expect(summary.directDependencyCount).toBeGreaterThan(0)
    expect(summary.totalDeclaredDependencyCount).toBe(
      summary.directDependencyCount + summary.devDependencyCount,
    )
    expect(summary.sbomReady).toBe(true)
    expect(summary.vulnerabilityScanReady).toBe(true)
  })
})

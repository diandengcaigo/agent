import { describe, expect, it } from 'vitest'

import { getRuntimeBenchmarkFinalBom } from './runtime-benchmark-final-bom'

describe('runtime-benchmark-final-bom', () => {
  it('summarizes runtime benchmark and final bom coverage', () => {
    const summary = getRuntimeBenchmarkFinalBom()

    expect(summary.runtimeCatalogCount).toBeGreaterThan(0)
    expect(summary.contractCoverageCount).toBe(9)
    expect(summary.finalBomReady).toBe(true)
    expect(summary.status).toBe('warn')
    expect(summary.benchmarkEntries).toHaveLength(9)
  })
})

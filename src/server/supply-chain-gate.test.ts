import { describe, expect, it } from 'vitest'

import { summarizeSupplyChainGate } from './supply-chain-gate'

describe('supply-chain-gate', () => {
  it('summarizes the local supply-chain gate', () => {
    const gate = summarizeSupplyChainGate(
      {
        packageName: 'bytedance-agenthub',
        packageVersion: '0.1.0',
        license: 'AGPL-3.0-only',
        lockfilePresent: true,
        directDependencyCount: 1,
        devDependencyCount: 1,
        totalDeclaredDependencyCount: 2,
        topDependencies: [],
        controls: [],
        sbomReady: true,
        provenanceReady: false,
        vulnerabilityScanReady: true,
      },
      {
        format: 'paac-sbom-fragment-v1',
        generatedAt: 1,
        packageName: 'bytedance-agenthub',
        packageVersion: '0.1.0',
        lockfilePresent: true,
        componentCount: 2,
        components: [
          { name: 'a', version: '1.0.0', source: 'dependencies', kind: 'runtime' },
          { name: 'b', version: '2.0.0', source: 'devDependencies', kind: 'development' },
        ],
        ready: true,
        controls: ['mock'],
        evidence: ['mock'],
      },
      {
        id: 'audit-command',
        title: 'Audit command gate',
        target: 'pnpm audit can run against the current registry',
        status: 'warn',
        current: 'mock audit warning',
        evidence: ['mock'],
      },
    )

    expect(gate.totalSignals).toBe(4)
    expect(gate.checks.some((check) => check.id === 'audit-command')).toBe(true)
    expect(gate.sbomReady).toBe(true)
    expect(gate.provenanceReady).toBe(false)
  })
})

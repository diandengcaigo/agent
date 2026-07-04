import { describe, expect, it } from 'vitest'

import { getSupplyChainProvenanceSlot } from './supply-chain-provenance-slot'

describe('supply-chain-provenance-slot', () => {
  it('summarizes the local provenance slot', () => {
    const slot = getSupplyChainProvenanceSlot()

    expect(slot.slotId).toBe('paac-supply-chain-provenance-slot')
    expect(slot.slotDefined).toBe(true)
    expect(slot.externalAttestationReady).toBe(false)
    expect(slot.status).toBe('warn')
    expect(slot.evidence.some((item) => item.includes('docs/paac-supply-chain-provenance-slot.md'))).toBe(true)
  })
})

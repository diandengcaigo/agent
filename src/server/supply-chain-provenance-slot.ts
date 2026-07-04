import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { getSupplyChainGateSummary } from './supply-chain-gate'
import { getSupplyChainSummary } from './supply-chain-summary'

export interface SupplyChainProvenanceSlotSummary {
  slotId: string
  slotDefined: boolean
  externalAttestationReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export function getSupplyChainProvenanceSlot(): SupplyChainProvenanceSlotSummary {
  const summary = getSupplyChainSummary()
  const gate = getSupplyChainGateSummary()
  const slotDefined = ['docs/paac-supply-chain-provenance-slot.md', 'docs/paac-supply-chain-provenance-slot-gate.md'].every((path) =>
    existsSync(join(process.cwd(), path)),
  )
  const externalAttestationReady = summary.provenanceReady

  return {
    slotId: 'paac-supply-chain-provenance-slot',
    slotDefined,
    externalAttestationReady,
    status: slotDefined ? (externalAttestationReady ? 'pass' : 'warn') : 'fail',
    current: slotDefined
      ? externalAttestationReady
        ? 'Provenance slot defined and external attestation ready'
        : 'Provenance slot defined; awaiting external attestation'
      : 'Provenance slot documentation missing',
    controls: [
      'Provenance slot is tied to the supply-chain gate readiness path.',
      'The slot stays warn until external attestation becomes available.',
      'The slot must keep SBOM, audit, and lockfile evidence visible.',
    ],
    evidence: [
      'docs/paac-supply-chain-provenance-slot.md',
      'docs/paac-supply-chain-provenance-slot-gate.md',
      'docs/paac-supply-chain-provenance-slot-evidence.md',
      'docs/paac-supply-chain-gate.md',
      'docs/paac-control-evidence.md',
      'src/server/supply-chain-summary.ts',
      'src/server/supply-chain-gate.ts',
      ...gate.evidence,
    ],
  }
}

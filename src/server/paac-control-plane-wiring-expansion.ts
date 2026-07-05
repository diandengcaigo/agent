import { getApisixSvixSummary, type ApisixSvixSummary } from '@/server/apisix-svix-summary'
import { getOpenBaoEsoSummary, type OpenBaoEsoSummary } from '@/server/openbao-eso-summary'
import { getOpenFgaOpaSummary, type OpenFgaOpaSummary } from '@/server/openfga-opa-summary'
import { getSpireSummary, type SpireSummary } from '@/server/spire-summary'

export type PaacControlPlaneWiringExpansionStatus = 'pass' | 'warn' | 'fail'

export interface PaacControlPlaneWiringExpansionLane {
  id: string
  title: string
  status: PaacControlPlaneWiringExpansionStatus
  current: string
  nextAction: string
  evidence: string[]
}

export interface PaacControlPlaneWiringExpansionSummary {
  policyLaneReady: boolean
  identityLaneReady: boolean
  secretLaneReady: boolean
  webhookLaneReady: boolean
  groupedTrialReady: boolean
  status: PaacControlPlaneWiringExpansionStatus
  current: string
  controls: string[]
  evidence: string[]
  lanes: PaacControlPlaneWiringExpansionLane[]
}

export function getPaacControlPlaneWiringExpansionSummary(): PaacControlPlaneWiringExpansionSummary {
  const policy = getOpenFgaOpaSummary()
  const identity = getSpireSummary()
  const secret = getOpenBaoEsoSummary()
  const webhook = getApisixSvixSummary()

  const policyLaneReady = isLaneReady(policy)
  const identityLaneReady = isLaneReady(identity)
  const secretLaneReady = isLaneReady(secret)
  const webhookLaneReady = isLaneReady(webhook)
  const groupedTrialReady = policyLaneReady && identityLaneReady && secretLaneReady && webhookLaneReady

  const lanes: PaacControlPlaneWiringExpansionLane[] = [
    toLane(
      'policy',
      'Policy lane',
      policy,
      'Keep local permission boundaries as the default and add policy engine wiring only when cross-project policy becomes unavoidable.',
    ),
    toLane(
      'identity',
      'Identity lane',
      identity,
      'Keep local identity boundaries as the default and add SPIRE wiring only when workload identity needs platform-level binding.',
    ),
    toLane(
      'secret',
      'Secret lane',
      secret,
      'Keep local secret boundaries as the default and add OpenBao / ESO wiring only when rotation or distribution needs platform-level control.',
    ),
    toLane(
      'webhook',
      'Webhook lane',
      webhook,
      'Keep local webhook boundaries as the default and add APISIX / Svix wiring only when external gateway routing is required.',
    ),
  ]

  return {
    policyLaneReady,
    identityLaneReady,
    secretLaneReady,
    webhookLaneReady,
    groupedTrialReady,
    status: groupedTrialReady ? 'warn' : 'warn',
    current: groupedTrialReady
      ? 'Control-plane wiring stays grouped by lane, but current runtime still uses local boundaries as default.'
      : 'Control-plane wiring expansion is incomplete because one or more lane boundaries are missing.',
    controls: [
      'Keep local permission, identity, secret, and webhook boundaries as the default path.',
      'Treat policy, identity, secret, and webhook wiring as separate migration lanes even when trialed together.',
      'Do not mark external control-plane migration complete until lane-specific runtime wiring exists.',
    ],
    evidence: [
      'docs/paac-control-plane-wiring-trial.md',
      'docs/paac-follow-up-program.md',
      'docs/paac-follow-up-watchlist.md',
      'src/server/openfga-opa-summary.ts',
      'src/server/spire-summary.ts',
      'src/server/openbao-eso-summary.ts',
      'src/server/apisix-svix-summary.ts',
    ],
    lanes,
  }
}

function toLane(
  id: string,
  title: string,
  summary: OpenFgaOpaSummary | SpireSummary | OpenBaoEsoSummary | ApisixSvixSummary,
  nextAction: string,
): PaacControlPlaneWiringExpansionLane {
  return {
    id,
    title,
    status: summary.status,
    current: summary.current,
    nextAction,
    evidence: summary.evidence,
  }
}

function isLaneReady(summary: OpenFgaOpaSummary | SpireSummary | OpenBaoEsoSummary | ApisixSvixSummary): boolean {
  return summary.status === 'pass' || summary.status === 'warn'
}

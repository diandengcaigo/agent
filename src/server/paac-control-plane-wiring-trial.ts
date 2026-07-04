import { getApisixSvixSummary } from './apisix-svix-summary'
import { getOpenBaoEsoSummary } from './openbao-eso-summary'
import { getOpenFgaOpaSummary } from './openfga-opa-summary'
import { getSpireSummary } from './spire-summary'

export type ControlPlaneWiringTrialStatus = 'pass' | 'warn' | 'fail'

export interface ControlPlaneWiringTrialCheck {
  id: string
  title: string
  target: string
  status: ControlPlaneWiringTrialStatus
  current: string
  evidence: string[]
}

export interface ControlPlaneWiringTrialSummary {
  policyTrialReady: boolean
  identityTrialReady: boolean
  secretTrialReady: boolean
  webhookTrialReady: boolean
  trialReady: boolean
  status: ControlPlaneWiringTrialStatus
  current: string
  controls: string[]
  evidence: string[]
  checks: ControlPlaneWiringTrialCheck[]
}

export function getControlPlaneWiringTrialSummary(): ControlPlaneWiringTrialSummary {
  const policy = getOpenFgaOpaSummary()
  const identity = getSpireSummary()
  const secret = getOpenBaoEsoSummary()
  const webhook = getApisixSvixSummary()

  const policyTrialReady = policy.externalPolicyEnginePresent || policy.localPermissionBoundaryPresent
  const identityTrialReady = identity.workloadIdentityControllerPresent || identity.localIdentityBoundaryPresent
  const secretTrialReady = secret.externalSecretPlatformPresent || secret.localSecretBoundaryPresent
  const webhookTrialReady = webhook.gatewayWiringPresent || webhook.webhookRoutePresent
  const trialReady = policyTrialReady && identityTrialReady && secretTrialReady && webhookTrialReady

  const checks: ControlPlaneWiringTrialCheck[] = [
    {
      id: 'policy-trial',
      title: 'Policy trial boundary',
      target: 'Policy should stay trialable without replacing local permission controls',
      status: policyTrialReady ? 'pass' : 'warn',
      current: policy.current,
      evidence: policy.evidence,
    },
    {
      id: 'identity-trial',
      title: 'Identity trial boundary',
      target: 'Identity should stay trialable without replacing local identity controls',
      status: identityTrialReady ? 'pass' : 'warn',
      current: identity.current,
      evidence: identity.evidence,
    },
    {
      id: 'secret-trial',
      title: 'Secret trial boundary',
      target: 'Secret platform should stay trialable without replacing local secret controls',
      status: secretTrialReady ? 'pass' : 'warn',
      current: secret.current,
      evidence: secret.evidence,
    },
    {
      id: 'webhook-trial',
      title: 'Webhook trial boundary',
      target: 'Webhook gateway should stay trialable without replacing local webhook controls',
      status: webhookTrialReady ? 'pass' : 'warn',
      current: webhook.current,
      evidence: webhook.evidence,
    },
    {
      id: 'trial-state',
      title: 'Trial readiness',
      target: 'Control plane trial should be started as one grouped effort',
      status: trialReady ? 'pass' : 'warn',
      current: trialReady ? 'Control plane wiring trial can begin' : 'Control plane wiring trial still needs boundary coverage',
      evidence: [
        'docs/paac-control-plane-wiring-trial.md',
        'docs/paac-follow-up-program.md',
        'docs/paac-follow-up-watchlist.md',
      ],
    },
  ]

  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: ControlPlaneWiringTrialStatus = failedSignals > 0 ? 'fail' : trialReady ? 'pass' : 'warn'

  return {
    policyTrialReady,
    identityTrialReady,
    secretTrialReady,
    webhookTrialReady,
    trialReady,
    status,
    current: trialReady
      ? 'Control plane wiring trial is ready to start from existing boundaries.'
      : 'Control plane wiring trial remains gated by boundary coverage.',
    controls: [
      'Keep local control surfaces as the default path.',
      'Trial one control-plane dimension at a time if the grouped trial proves too large.',
      'Promote a control plane into wiring only after explicit trial evidence is recorded.',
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
    checks,
  }
}

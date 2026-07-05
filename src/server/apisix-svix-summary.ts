import { getApisixSvixGateSummary } from './apisix-svix-gate'

export interface ApisixSvixSummary {
  webhookRoutePresent: boolean
  subscriptionCrudPresent: boolean
  signatureCheckPresent: boolean
  eventEvidencePresent: boolean
  gatewayWiringPresent: boolean
  gatewayPlanReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export function getApisixSvixSummary(): ApisixSvixSummary {
  const gate = getApisixSvixGateSummary()

  return {
    webhookRoutePresent: gate.webhookRoutePresent,
    subscriptionCrudPresent: gate.subscriptionCrudPresent,
    signatureCheckPresent: gate.signatureCheckPresent,
    eventEvidencePresent: gate.eventEvidencePresent,
    gatewayWiringPresent: gate.gatewayWiringPresent,
    gatewayPlanReady: false,
    status: 'warn',
    current: gate.gatewayWiringPresent
      ? 'Gateway wiring signals exist, but current runtime still keeps local webhook boundaries as default.'
      : 'Local webhook boundaries remain the default path; APISIX / Svix is still a future gateway plan.',
    controls: [
      'Keep local webhook routes and subscription CRUD visible.',
      'Treat APISIX / Svix as future gateway / webhook platform only.',
      'Do not mark gateway migration complete until runtime wiring exists.',
    ],
    evidence: [
      'docs/paac-apisix-svix.md',
      'docs/paac-apisix-svix-operator.md',
      'docs/paac-apisix-svix-gate.md',
      'src/server/apisix-svix-gate.ts',
    ],
  }
}

import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

export interface ApisixSvixGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface ApisixSvixGateSummary {
  webhookRoutePresent: boolean
  subscriptionCrudPresent: boolean
  signatureCheckPresent: boolean
  eventEvidencePresent: boolean
  gatewayWiringPresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ApisixSvixGateCheck[]
  evidence: string[]
}

export function summarizeApisixSvixGate(
  webhookServiceText = readText('src/server/webhook-service.ts'),
  webhookRouteText = readText('src/app/api/webhooks/[name]/route.ts'),
  subscriptionRouteText = readText('src/app/api/webhook-subscriptions/route.ts'),
  boundaryText = readText('docs/paac-apisix-svix.md'),
): ApisixSvixGateSummary {
  const webhookRoutePresent = existsSync('src/app/api/webhooks/[name]/route.ts') && webhookRouteText.length > 0
  const subscriptionCrudPresent =
    existsSync('src/app/api/webhook-subscriptions/route.ts') && subscriptionRouteText.length > 0
  const signatureCheckPresent = /signature|hmac/i.test(webhookServiceText)
  const eventEvidencePresent = /webhook_events|event/i.test(webhookServiceText)
  const gatewayWiringPresent =
    existsSync('src/app/api/apisix') || existsSync('src/server/apisix.ts') || existsSync('src/server/svix.ts')

  const checks: ApisixSvixGateCheck[] = [
    {
      id: 'webhook-route',
      title: 'Webhook route',
      target: 'Local webhook route should remain visible while APISIX / Svix is absent.',
      status: webhookRoutePresent ? 'pass' : 'fail',
      current: webhookRoutePresent ? 'webhook route present' : 'webhook route missing',
      evidence: ['src/app/api/webhooks/[name]/route.ts'],
    },
    {
      id: 'subscription-crud',
      title: 'Subscription CRUD',
      target: 'Webhook subscription CRUD should remain checkable.',
      status: subscriptionCrudPresent ? 'pass' : 'fail',
      current: subscriptionCrudPresent ? 'subscription CRUD present' : 'subscription CRUD missing',
      evidence: ['src/app/api/webhook-subscriptions/route.ts'],
    },
    {
      id: 'signature-check',
      title: 'Signature check',
      target: 'Webhook signature check should remain checkable.',
      status: signatureCheckPresent ? 'pass' : 'warn',
      current: signatureCheckPresent ? 'signature check present' : 'signature check not detected',
      evidence: ['src/server/webhook-service.ts'],
    },
    {
      id: 'event-evidence',
      title: 'Event evidence',
      target: 'Webhook event evidence should remain checkable.',
      status: eventEvidencePresent ? 'pass' : 'warn',
      current: eventEvidencePresent ? 'event evidence present' : 'event evidence not detected',
      evidence: ['src/server/webhook-service.ts'],
    },
    {
      id: 'gateway-wiring',
      title: 'Gateway wiring',
      target: 'APISIX / Svix runtime should exist before migration can be marked complete.',
      status: gatewayWiringPresent ? 'pass' : 'warn',
      current: gatewayWiringPresent ? 'gateway wiring detected' : 'gateway wiring not detected',
      evidence: ['docs/paac-apisix-svix.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    webhookRoutePresent,
    subscriptionCrudPresent,
    signatureCheckPresent,
    eventEvidencePresent,
    gatewayWiringPresent,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'src/app/api/webhooks/[name]/route.ts',
      'src/app/api/webhook-subscriptions/route.ts',
      'src/server/webhook-service.ts',
      'docs/paac-apisix-svix.md',
      'docs/paac-apisix-svix-operator.md',
    ],
  }
}

export function getApisixSvixGateSummary(): ApisixSvixGateSummary {
  return summarizeApisixSvixGate()
}

function readText(relPath: string): string {
  try {
    return readFileSync(relPath, 'utf8')
  } catch {
    return ''
  }
}

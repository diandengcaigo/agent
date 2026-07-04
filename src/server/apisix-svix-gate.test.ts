import { describe, expect, it } from 'vitest'

import { summarizeApisixSvixGate } from './apisix-svix-gate'

describe('apisix-svix-gate', () => {
  it('summarizes local webhook boundary and external gateway absence', () => {
    const summary = summarizeApisixSvixGate(
      'signature hmac webhook_events',
      'route',
      'subscription',
      '# APISIX / Svix\n',
    )

    expect(summary.webhookRoutePresent).toBe(true)
    expect(summary.subscriptionCrudPresent).toBe(true)
    expect(summary.signatureCheckPresent).toBe(true)
    expect(summary.eventEvidencePresent).toBe(true)
    expect(summary.gatewayWiringPresent).toBe(false)
    expect(summary.totalSignals).toBe(5)
    expect(summary.passedSignals).toBe(4)
    expect(summary.failedSignals).toBe(0)
  })
})

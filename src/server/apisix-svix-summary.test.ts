import { describe, expect, it } from 'vitest'

import { getApisixSvixSummary } from './apisix-svix-summary'

describe('apisix-svix-summary', () => {
  it('keeps the gateway plan in future-state mode', () => {
    const summary = getApisixSvixSummary()

    expect(summary.webhookRoutePresent).toBe(true)
    expect(summary.gatewayPlanReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.controls.length).toBeGreaterThan(0)
  })
})

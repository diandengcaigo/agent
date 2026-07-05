import { describe, expect, it } from 'vitest'

import { getKeycloakOryPolisSummary } from './keycloak-ory-polis-summary'

describe('keycloak-ory-polis-summary', () => {
  it('keeps the IAM plan in future-state mode', () => {
    const summary = getKeycloakOryPolisSummary()

    expect(summary.localAuthBoundaryPresent).toBe(true)
    expect(summary.migrationReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.controls.length).toBeGreaterThan(0)
  })
})

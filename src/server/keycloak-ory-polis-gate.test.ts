import { describe, expect, it } from 'vitest'

import { summarizeKeycloakOryPolisGate } from './keycloak-ory-polis-gate'

describe('keycloak-ory-polis-gate', () => {
  it('summarizes local auth boundary and external IAM absence', () => {
    const summary = summarizeKeycloakOryPolisGate(
      'settings boundary',
      'OAuth PKCE auth',
      'mobile token auth',
      '# Keycloak / Ory Polis\nexternal IAM\n',
    )

    expect(summary.localAuthBoundaryPresent).toBe(true)
    expect(summary.oauthPkcePresent).toBe(true)
    expect(summary.mobileAuthPresent).toBe(true)
    expect(summary.externalIamPresent).toBe(false)
    expect(summary.totalSignals).toBe(4)
    expect(summary.passedSignals).toBe(3)
    expect(summary.failedSignals).toBe(0)
  })
})

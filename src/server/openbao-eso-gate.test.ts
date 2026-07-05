import { describe, expect, it } from 'vitest'

import { summarizeOpenBaoEsoGate } from './openbao-eso-gate'

describe('openbao-eso-gate', () => {
  it('summarizes local secret boundary and external secret platform absence', () => {
    const summary = summarizeOpenBaoEsoGate(
      'api key oauth secret webhook',
      'oauth secret',
      'webhook secret',
      '# OpenBao / ESO\n',
    )

    expect(summary.localSecretBoundaryPresent).toBe(true)
    expect(summary.apiKeyAndOauthSecretPresent).toBe(true)
    expect(summary.webhookSecretPresent).toBe(true)
    expect(summary.externalSecretPlatformPresent).toBe(false)
    expect(summary.totalSignals).toBe(4)
    expect(summary.passedSignals).toBe(3)
    expect(summary.failedSignals).toBe(0)
  })
})

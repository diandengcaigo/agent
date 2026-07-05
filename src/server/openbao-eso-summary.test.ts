import { describe, expect, it } from 'vitest'

import { getOpenBaoEsoSummary } from './openbao-eso-summary'

describe('openbao-eso-summary', () => {
  it('keeps the secret platform plan in future-state mode', () => {
    const summary = getOpenBaoEsoSummary()

    expect(summary.localSecretBoundaryPresent).toBe(true)
    expect(summary.migrationReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.controls.length).toBeGreaterThan(0)
  })
})

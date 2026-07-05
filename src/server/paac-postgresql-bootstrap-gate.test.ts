import { describe, expect, it } from 'vitest'

import { getPaacPostgresqlBootstrapGateSummary } from './paac-postgresql-bootstrap-gate'

describe('paac-postgresql-bootstrap-gate', () => {
  it('summarizes the current postgres bootstrap boundary', () => {
    const summary = getPaacPostgresqlBootstrapGateSummary()

    expect(summary.totalSignals).toBe(4)
    expect(summary.checks.some((check) => check.id === 'sqlite-first-runtime')).toBe(true)
    expect(summary.checks.some((check) => check.id === 'bootstrap-plan')).toBe(true)
    expect(summary.bootstrapPathDefined).toBe(true)
    expect(summary.sqliteFirst).toBe(true)
  })
})

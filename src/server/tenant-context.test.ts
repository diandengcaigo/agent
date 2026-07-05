import { describe, expect, it } from 'vitest'

import { summarizeTenantContext } from './tenant-context'

describe('summarizeTenantContext', () => {
  it('marks the representative tenant context baseline as healthy', () => {
    const summary = summarizeTenantContext({
      identitySignals: [
        'identity 1',
        'identity 2',
        'identity 3',
        'identity 4',
      ],
      runtimeSignals: [
        'runtime 1',
        'runtime 2',
        'runtime 3',
        'runtime 4',
      ],
      managementSignals: ['management 1', 'management 2'],
      documentationSignals: ['doc 1', 'doc 2', 'doc 3', 'doc 4'],
    })

    expect(summary.passedSignals).toBe(4)
    expect(summary.failedSignals).toBe(0)
    expect(summary.identitySignals).toBe(4)
    expect(summary.runtimeSignals).toBe(4)
    expect(summary.checks.find((check) => check.id === 'tenant-identity')?.status).toBe('pass')
    expect(summary.checks.find((check) => check.id === 'tenant-management')?.status).toBe('pass')
  })

  it('flags missing tenant context propagation', () => {
    const summary = summarizeTenantContext({
      identitySignals: ['identity 1'],
      runtimeSignals: ['runtime 1'],
      managementSignals: ['management 1'],
      documentationSignals: ['doc 1'],
    })

    expect(summary.failedSignals).toBe(4)
    expect(summary.checks.find((check) => check.id === 'tenant-runtime')?.status).toBe('fail')
    expect(summary.checks.find((check) => check.id === 'tenant-documentation')?.status).toBe('fail')
  })
})

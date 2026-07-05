import { describe, expect, it } from 'vitest'

import { summarizeTenantIsolationSuite } from './tenant-isolation-suite'

describe('summarizeTenantIsolationSuite', () => {
  it('marks the representative tenant isolation baseline as healthy', () => {
    const summary = summarizeTenantIsolationSuite({
      projectScopedSignals: [
        'project scope 1',
        'project scope 2',
        'project scope 3',
        'project scope 4',
        'project scope 5',
        'project scope 6',
      ],
      workspaceGuardSignals: [
        'workspace guard 1',
        'workspace guard 2',
        'workspace guard 3',
        'workspace guard 4',
        'workspace guard 5',
      ],
      agentBoundarySignals: ['agent boundary 1', 'agent boundary 2', 'agent boundary 3'],
      controlSurfaceSignals: ['control 1', 'control 2', 'control 3', 'control 4'],
    })

    expect(summary.passedSignals).toBe(4)
    expect(summary.failedSignals).toBe(0)
    expect(summary.projectScopedSignals).toBe(6)
    expect(summary.workspaceGuardSignals).toBe(5)
    expect(summary.checks.find((check) => check.id === 'project-scoping')?.status).toBe('pass')
    expect(summary.checks.find((check) => check.id === 'workspace-boundary')?.status).toBe('pass')
  })

  it('flags missing isolation coverage', () => {
    const summary = summarizeTenantIsolationSuite({
      projectScopedSignals: ['project scope 1'],
      workspaceGuardSignals: ['workspace guard 1', 'workspace guard 2'],
      agentBoundarySignals: ['agent boundary 1'],
      controlSurfaceSignals: ['control 1'],
    })

    expect(summary.failedSignals).toBe(4)
    expect(summary.checks.find((check) => check.id === 'project-scoping')?.status).toBe('fail')
    expect(summary.checks.find((check) => check.id === 'control-surface')?.status).toBe('fail')
  })
})

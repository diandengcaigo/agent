import { describe, expect, it } from 'vitest'

import { summarizePaacReleaseRunSuite } from './paac-release-run-suite'

describe('summarizePaacReleaseRunSuite', () => {
  it('marks the representative release baseline as healthy', () => {
    const summary = summarizePaacReleaseRunSuite({
      releaseSignals: [
        'release 1',
        'release 2',
        'release 3',
        'release 4',
        'release 5',
      ],
      runtimeSignals: ['runtime 1', 'runtime 2', 'runtime 3', 'runtime 4'],
      docsSignals: ['docs 1', 'docs 2', 'docs 3', 'docs 4', 'docs 5'],
      controlSurfaceSignals: ['control 1', 'control 2', 'control 3'],
    })

    expect(summary.passedSignals).toBe(4)
    expect(summary.failedSignals).toBe(0)
    expect(summary.releaseSignals).toBe(5)
    expect(summary.docsSignals).toBe(5)
    expect(summary.checks.find((check) => check.id === 'release-composition')?.status).toBe('pass')
    expect(summary.checks.find((check) => check.id === 'docs-entrypoints')?.status).toBe('pass')
  })

  it('flags missing release baseline coverage', () => {
    const summary = summarizePaacReleaseRunSuite({
      releaseSignals: ['release 1'],
      runtimeSignals: ['runtime 1'],
      docsSignals: ['docs 1'],
      controlSurfaceSignals: ['control 1'],
    })

    expect(summary.failedSignals).toBe(4)
    expect(summary.checks.find((check) => check.id === 'release-composition')?.status).toBe('fail')
    expect(summary.checks.find((check) => check.id === 'control-surface')?.status).toBe('fail')
  })
})

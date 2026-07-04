import { describe, expect, it } from 'vitest'

import type { RunToolEvidence } from './dispatch-run-evidence'
import { getAgentEvalGateSummary } from './agent-eval-gate'
import { summarizeVerificationIndependence } from './agent-eval-gate'

describe('getAgentEvalGateSummary', () => {
  it('passes the representative evaluation cases', () => {
    const summary = getAgentEvalGateSummary()

    expect(summary.totalCases).toBe(5)
    expect(summary.passedCases).toBe(5)
    expect(summary.failedCases).toBe(0)
    expect(summary.checks.every((check) => check.status === 'pass')).toBe(true)
  })
})

describe('summarizeVerificationIndependence', () => {
  it('downgrades highly correlated verifier evidence', () => {
    const evidence: RunToolEvidence = {
      fileWrites: [],
      commands: [
        {
          command: 'pnpm test src/server/agent-eval-gate.test.ts',
          cwd: process.cwd(),
          exitCode: 0,
          timedOut: false,
          isError: false,
        },
      ],
    }

    const summary = summarizeVerificationIndependence(
      {
        status: 'complete',
        summary: 'Verified via the same command.',
        commandsRun: [{ command: 'pnpm test src/server/agent-eval-gate.test.ts', exitCode: 0 }],
      },
      evidence,
    )

    expect(summary.degraded).toBe(true)
    expect(summary.independentSources).toBe(0)
    expect(summary.correlationScore).toBe(0.5)
  })

  it('keeps independent verifier evidence green', () => {
    const evidence: RunToolEvidence = {
      fileWrites: [
        {
          path: 'src/server/agent-eval-gate.ts',
          absolutePath: 'E:/bitdance-agenthub/src/server/agent-eval-gate.ts',
          bytes: 128,
          applied: 'auto',
        },
      ],
      commands: [
        {
          command: 'pnpm test src/server/agent-eval-gate.test.ts',
          cwd: process.cwd(),
          exitCode: 0,
          timedOut: false,
          isError: false,
        },
      ],
    }

    const summary = summarizeVerificationIndependence(
      {
        status: 'complete',
        summary: 'Verified with runtime evidence and a file change.',
        acceptanceResults: [],
      },
      evidence,
    )

    expect(summary.degraded).toBe(false)
    expect(summary.independentSources).toBe(2)
    expect(summary.correlationScore).toBeLessThan(0.5)
  })
})

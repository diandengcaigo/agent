import { describe, expect, it } from 'vitest'

import { getRuntimeWiringTrialSummary } from './paac-runtime-wiring-trial'

describe('paac-runtime-wiring-trial', () => {
  it('summarizes the runtime wiring trial boundary', () => {
    const summary = getRuntimeWiringTrialSummary()

    expect(summary.status).toMatch(/pass|warn|fail/)
    expect(summary.checks).toHaveLength(5)
    expect(summary.checks[0]?.id).toBe('runtime-port')
    expect(summary.checks[4]?.id).toBe('trial-state')
    expect(summary.selectedPilot).toBe('langgraph')
    expect(summary.runnableChecklist).toHaveLength(3)
    expect(summary.trialGate.current).toContain('LangGraph')
  })
})

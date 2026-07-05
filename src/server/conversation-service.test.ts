import { describe, expect, it } from 'vitest'

import { ensureAtMostOneOrchestrator } from './conversation-service'

describe('ensureAtMostOneOrchestrator', () => {
  it('allows zero or one orchestrator', () => {
    expect(() =>
      ensureAtMostOneOrchestrator([
        { id: 'a', isOrchestrator: false },
        { id: 'b', isOrchestrator: true },
      ]),
    ).not.toThrow()
  })

  it('rejects multiple orchestrators in the same conversation', () => {
    expect(() =>
      ensureAtMostOneOrchestrator([
        { id: 'a', isOrchestrator: true },
        { id: 'b', isOrchestrator: true },
      ]),
    ).toThrow('at most one Orchestrator')
  })
})

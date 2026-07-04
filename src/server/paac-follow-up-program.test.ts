import { describe, expect, it } from 'vitest'

import { getPaacFollowUpProgram } from './paac-follow-up-program'

describe('paac-follow-up-program', () => {
  it('returns the ordered follow-up tracks', () => {
    const program = getPaacFollowUpProgram()

    expect(program.status).toBe('warn')
    expect(program.tracks).toHaveLength(6)
    expect(program.tracks[0]?.id).toBe('runtime-wiring')
    expect(program.tracks[0]?.nextAction).toContain('wiring checklist')
    expect(program.tracks[5]?.id).toBe('k8s-rollout')
  })
})

import { describe, expect, it } from 'vitest'

import { getGitOpsRolloutsSummary } from './gitops-rollouts-summary'

describe('gitops-rollouts-summary', () => {
  it('keeps GitOps as future-state only', async () => {
    const summary = await getGitOpsRolloutsSummary()

    expect(summary.gitOpsPlanReady).toBe(false)
    expect(summary.status).toBe('warn')
    expect(summary.controls.length).toBeGreaterThan(0)
  })
})

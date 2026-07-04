import { describe, expect, it } from 'vitest'

import { summarizeGitOpsRolloutsGate } from './gitops-rollouts-gate'

describe('gitops-rollouts-gate', () => {
  it('summarizes local release baseline and GitOps absence', async () => {
    const summary = await summarizeGitOpsRolloutsGate(
      'release suite',
      'release gate',
      'release note template',
      'freeze baseline',
      '# GitOps / Argo Rollouts\nrollout\n',
    )

    expect(summary.localReleaseBaselinePresent).toBe(true)
    expect(summary.freezeBaselinePresent).toBe(true)
    expect(summary.releaseNoteTemplatePresent).toBe(true)
    expect(summary.gitOpsControllerPresent).toBe(false)
    expect(summary.rolloutResourcePresent).toBe(true)
    expect(summary.totalSignals).toBe(5)
    expect(summary.passedSignals).toBe(4)
    expect(summary.failedSignals).toBe(0)
  })
})

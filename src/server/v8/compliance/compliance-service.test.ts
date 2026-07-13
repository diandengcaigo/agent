import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  buildCompliancePreview,
  createComplianceRun,
  getComplianceRun,
  listCompliancePolicyPacks,
  replayComplianceRun,
  resetComplianceRuns,
} from './index'

describe('continuous compliance', () => {
  beforeEach(() => {
    process.env.AGENTHUB_COMPLIANCE_WORKSPACE_CLEAN = 'true'
    process.env.AGENTHUB_COMPLIANCE_DIFF_CHECK_PASS = 'true'
  })

  afterEach(() => {
    delete process.env.AGENTHUB_COMPLIANCE_WORKSPACE_CLEAN
    delete process.env.AGENTHUB_COMPLIANCE_DIFF_CHECK_PASS
    resetComplianceRuns()
  })

  it('builds a deterministic release readiness preview', async () => {
    const packs = listCompliancePolicyPacks()
    expect(packs[0]?.id).toBe('release-readiness')

    const preview = await buildCompliancePreview({
      organizationId: 'org-a',
      policyPackId: 'release-readiness',
      createdBy: 'local-user',
    })

    const replay = await buildCompliancePreview({
      organizationId: 'org-a',
      policyPackId: 'release-readiness',
      createdBy: 'local-user',
    })

    expect(preview.conclusion).toBe('PASS')
    expect(preview.resultHash).toBe(replay.resultHash)
    expect(preview.lineage.inputSnapshotHash).toBe(replay.lineage.inputSnapshotHash)
    expect(preview.package.manifest.acceptedExclusions.length).toBeGreaterThanOrEqual(6)
    expect(preview.findings.every((finding) => finding.result === 'PASS')).toBeTruthy()
  })

  it('stores compliance runs and replays them without changing the result', async () => {
    const run = await createComplianceRun({
      organizationId: 'org-b',
      policyPackId: 'release-readiness',
      createdBy: 'local-user',
    })

    expect(run.organizationId).toBe('org-b')
    expect(run.conclusion).toBe('PASS')
    expect(run.package.manifest.runId).toBe(run.id)

    const stored = await getComplianceRun(run.id, 'org-b')
    expect(stored).not.toBeNull()
    expect(stored?.package.manifest.runId).toBe(run.id)

    const replay = await replayComplianceRun(run.id, 'org-b', 'local-user')
    expect(replay?.matches).toBe(true)

    const afterReplay = await getComplianceRun(run.id, 'org-b')
    expect(afterReplay?.replays).toHaveLength(1)
    expect(afterReplay?.replays[0]?.matches).toBe(true)
  })

  it('keeps runs isolated by organization', async () => {
    const run = await createComplianceRun({
      organizationId: 'org-c',
      policyPackId: 'release-readiness',
    })

    expect(await getComplianceRun(run.id, 'org-c')).not.toBeNull()
    expect(await getComplianceRun(run.id, 'org-d')).toBeNull()
  })
})

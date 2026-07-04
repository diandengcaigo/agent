import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

import { getPaacReleaseRunSuiteSummary } from '@/server/paac-release-run-suite'

export interface GitOpsRolloutsGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface GitOpsRolloutsGateSummary {
  localReleaseBaselinePresent: boolean
  freezeBaselinePresent: boolean
  releaseNoteTemplatePresent: boolean
  gitOpsControllerPresent: boolean
  rolloutResourcePresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: GitOpsRolloutsGateCheck[]
  evidence: string[]
}

export async function getGitOpsRolloutsGateSummary(): Promise<GitOpsRolloutsGateSummary> {
  return summarizeGitOpsRolloutsGate()
}

export async function summarizeGitOpsRolloutsGate(
  releaseRunSuiteText = readText('src/server/paac-release-run-suite.ts'),
  releaseGateText = readText('docs/runbooks/paac-release-gate.md'),
  releaseNoteTemplateText = readText('docs/paac-v6.0-baseline-release.md'),
  freezeBaselineText = readText('docs/paac-freeze-baseline.md'),
  boundaryText = readText('docs/paac-gitops-rollouts.md'),
): Promise<GitOpsRolloutsGateSummary> {
  const releaseRunSuite = await getPaacReleaseRunSuiteSummary()
  const localReleaseBaselinePresent =
    releaseRunSuite.passedSignals >= 3 && releaseRunSuiteText.length > 0 && releaseGateText.length > 0
  const freezeBaselinePresent = existsSync('docs/paac-freeze-baseline.md') && freezeBaselineText.length > 0
  const releaseNoteTemplatePresent = existsSync('docs/paac-v6.0-baseline-release.md') && releaseNoteTemplateText.length > 0
  const gitOpsControllerPresent = existsSync('src/app/api/gitops') || existsSync('src/server/gitops.ts')
  const rolloutResourcePresent = existsSync('charts/agenthub/templates') && /rollout/i.test(boundaryText)

  const checks: GitOpsRolloutsGateCheck[] = [
    {
      id: 'local-release-baseline',
      title: 'Local release baseline',
      target: 'Local release gate and dossier should stay visible while GitOps is absent.',
      status: localReleaseBaselinePresent ? 'pass' : 'fail',
      current: localReleaseBaselinePresent ? 'local release baseline present' : 'local release baseline missing',
      evidence: ['src/server/paac-release-run-suite.ts', 'docs/runbooks/paac-release-gate.md'],
    },
    {
      id: 'freeze-baseline',
      title: 'Freeze baseline',
      target: 'Freeze baseline should remain checkable.',
      status: freezeBaselinePresent ? 'pass' : 'fail',
      current: freezeBaselinePresent ? 'freeze baseline present' : 'freeze baseline missing',
      evidence: ['docs/paac-freeze-baseline.md'],
    },
    {
      id: 'release-note-template',
      title: 'Release note template',
      target: 'Release note template should remain checkable.',
      status: releaseNoteTemplatePresent ? 'pass' : 'fail',
      current: releaseNoteTemplatePresent ? 'release note template present' : 'release note template missing',
      evidence: ['docs/paac-v6.0-baseline-release.md'],
    },
    {
      id: 'gitops-controller',
      title: 'GitOps controller',
      target: 'GitOps controller should exist before rollout migration can be marked complete.',
      status: gitOpsControllerPresent ? 'pass' : 'warn',
      current: gitOpsControllerPresent ? 'GitOps controller detected' : 'GitOps controller not detected',
      evidence: ['docs/paac-gitops-rollouts.md'],
    },
    {
      id: 'rollout-resource',
      title: 'Rollout resource',
      target: 'Rollout resource should exist before rollout migration can be marked complete.',
      status: rolloutResourcePresent ? 'pass' : 'warn',
      current: rolloutResourcePresent ? 'rollout resource detected' : 'rollout resource not detected',
      evidence: ['docs/paac-gitops-rollouts.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    localReleaseBaselinePresent,
    freezeBaselinePresent,
    releaseNoteTemplatePresent,
    gitOpsControllerPresent,
    rolloutResourcePresent,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'src/server/paac-release-run-suite.ts',
      'docs/runbooks/paac-release-gate.md',
      'docs/paac-freeze-baseline.md',
      'docs/paac-v6.0-baseline-release.md',
      'docs/paac-gitops-rollouts.md',
    ],
  }
}

function readText(relPath: string): string {
  try {
    return readFileSync(relPath, 'utf8')
  } catch {
    return ''
  }
}

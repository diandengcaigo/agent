import { getGitOpsRolloutsGateSummary } from './gitops-rollouts-gate'

export interface GitOpsRolloutsSummary {
  localReleaseBaselinePresent: boolean
  freezeBaselinePresent: boolean
  releaseNoteTemplatePresent: boolean
  gitOpsControllerPresent: boolean
  rolloutResourcePresent: boolean
  gitOpsPlanReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export async function getGitOpsRolloutsSummary(): Promise<GitOpsRolloutsSummary> {
  const gate = await getGitOpsRolloutsGateSummary()

  return {
    localReleaseBaselinePresent: gate.localReleaseBaselinePresent,
    freezeBaselinePresent: gate.freezeBaselinePresent,
    releaseNoteTemplatePresent: gate.releaseNoteTemplatePresent,
    gitOpsControllerPresent: gate.gitOpsControllerPresent,
    rolloutResourcePresent: gate.rolloutResourcePresent,
    gitOpsPlanReady: false,
    status: 'warn',
    current: gate.gitOpsControllerPresent
      ? 'GitOps controller signals exist, but the current release path still uses local release gate and freeze baseline.'
      : 'Local release gate and freeze baseline remain the active path; GitOps / Argo Rollouts is still a future plan.',
    controls: [
      'Keep local release gate and freeze baseline as the active release control surface.',
      'Do not mark GitOps rollout complete until controller and rollout resources exist.',
      'Treat Argo Rollouts as future-state only until platform evidence is added.',
    ],
    evidence: [
      'docs/paac-gitops-rollouts.md',
      'docs/paac-gitops-rollouts-operator.md',
      'docs/paac-gitops-rollouts-gate.md',
      'docs/paac-gitops-rollouts-evidence.md',
      'src/server/gitops-rollouts-gate.ts',
    ],
  }
}

import { listRuntimeProviderCatalog } from './runtime-provider-catalog'
import { readProviderSmokeReadiness, type ProviderSmokeReadiness } from './provider-smoke-readiness'

export type ProviderSmokeMatrixStatus = 'pass' | 'warn' | 'fail'

export interface ProviderSmokeMatrixRow {
  id: string
  title: string
  adapterName: string
  providerKinds: string[]
  coverageStatus: ProviderSmokeMatrixStatus
  current: string
  nextAction: string
  evidence: string[]
}

export interface ProviderSmokeMatrixSummary {
  readiness: ProviderSmokeReadiness
  providerCatalogCount: number
  smokeCoverageReady: boolean
  status: ProviderSmokeMatrixStatus
  current: string
  controls: string[]
  evidence: string[]
  rows: ProviderSmokeMatrixRow[]
}

export function getProviderSmokeMatrixSummary(
  env: Record<string, string | undefined> = process.env,
): ProviderSmokeMatrixSummary {
  const readiness = readProviderSmokeReadiness(env)
  const catalog = listRuntimeProviderCatalog()
  const providerCatalogCount = catalog.length

  const rows: ProviderSmokeMatrixRow[] = [
    {
      id: 'openai-direct',
      title: 'OpenAI direct smoke',
      adapterName: 'custom',
      providerKinds: ['openai'],
      coverageStatus: 'pass',
      current: readiness.provider === 'openai' ? readiness.command : readinessHint(readiness),
      nextAction: 'Keep this lane as the baseline real-provider smoke.',
      evidence: ['src/server/provider-smoke-readiness.ts', 'docs/runbooks/real-agent-smoke.md'],
    },
    {
      id: 'openai-compatible',
      title: 'OpenAI-compatible smoke',
      adapterName: 'custom',
      providerKinds: ['openai-compatible', 'deepseek', 'volcano-ark'],
      coverageStatus: 'pass',
      current: readiness.provider === 'openai-compatible' ? readiness.command : readinessHint(readiness),
      nextAction: 'Use this lane for compatible backends and drift checks.',
      evidence: ['src/server/provider-smoke-readiness.ts', 'docs/runbooks/paac-provider-smoke.md'],
    },
    {
      id: 'anthropic-direct',
      title: 'Anthropic smoke',
      adapterName: 'claude-code',
      providerKinds: ['anthropic'],
      coverageStatus: 'pass',
      current: readiness.provider === 'anthropic' ? readiness.command : readinessHint(readiness),
      nextAction: 'Keep this lane for Claude/Anthropic drift and operator notes.',
      evidence: ['src/server/provider-smoke-readiness.ts', 'docs/runbooks/real-agent-smoke.md'],
    },
    {
      id: 'codex-lane',
      title: 'Codex lane',
      adapterName: 'codex',
      providerKinds: ['responses-compatible', 'codex'],
      coverageStatus: 'warn',
      current: 'Codex uses a separate runtime path, so this lane stays explicit instead of piggybacking on the generic provider gate.',
      nextAction: 'Add a dedicated Codex smoke harness when Responses-specific drift needs independent coverage.',
      evidence: ['src/server/runtime-provider-catalog.ts', 'src/server/adapters/codex-adapter.ts', 'docs/paac-follow-up-program.md'],
    },
    {
      id: 'claude-code-lane',
      title: 'Claude Code runtime smoke',
      adapterName: 'claude-code',
      providerKinds: ['anthropic'],
      coverageStatus: 'warn',
      current: 'Claude Code runtime is separated from the generic Anthropic gate so runtime-specific prompt or tool drift can be tracked explicitly.',
      nextAction: 'Add a dedicated Claude Code smoke harness if runtime-specific drift needs separate evidence.',
      evidence: ['src/server/runtime-provider-catalog.ts', 'src/server/adapters/claude-code-adapter.ts', 'docs/paac-follow-up-program.md'],
    },
  ]

  const smokeCoverageReady =
    rows.filter((row) => row.coverageStatus === 'pass').length >= 3 && readiness.automatedReady
  const status: ProviderSmokeMatrixStatus = readiness.automatedReady ? 'warn' : 'warn'

  return {
    readiness,
    providerCatalogCount,
    smokeCoverageReady,
    status,
    current: smokeCoverageReady
      ? 'Current smoke matrix covers three direct provider lanes; Codex and Claude Code remain explicit follow-up lanes.'
      : readiness.provider
        ? `Provider smoke is ready for ${readiness.provider}, but the matrix still keeps Codex and Claude Code as explicit follow-up lanes.`
        : `Provider smoke is not configured yet; missing ${readiness.missing.join(', ')}. This is an environment gate, not a code regression.`,
    controls: [
      'Keep the three direct provider smoke lanes as the baseline.',
      'Keep Codex and Claude Code as explicit follow-up lanes when runtime-specific drift needs independent coverage.',
      'Do not mark a follow-up lane complete until it has its own evidence trail.',
    ],
    evidence: [
      'src/server/provider-smoke-readiness.ts',
      'src/server/runtime-provider-catalog.ts',
      'docs/runbooks/real-agent-smoke.md',
      'docs/runbooks/paac-provider-smoke.md',
      'docs/paac-follow-up-program.md',
      'docs/paac-follow-up-watchlist.md',
    ],
    rows,
  }
}

function readinessHint(readiness: ProviderSmokeReadiness): string {
  return readiness.provider
    ? `Provider smoke for ${readiness.provider} is configured, but this lane is not the active selection.`
    : `Provider smoke is not configured yet; missing ${readiness.missing.join(', ')}. This is an environment gate, not a code regression.`
}

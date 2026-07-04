import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface DifyFlowiseProviderAdapterCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface DifyFlowiseProviderAdapterSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  providerContractReady: boolean
  operatorGuideReady: boolean
  evidenceReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: DifyFlowiseProviderAdapterCheck[]
}

const CONTRACT_FILES = [
  'docs/paac-dify-flowise-provider-adapter.md',
  'docs/paac-dify-flowise-provider-adapter-gate.md',
  'docs/paac-dify-flowise-provider-adapter-evidence.md',
  'docs/paac-dify-flowise-provider-adapter-operator.md',
  'docs/paac-agent-runtime-port.md',
  'docs/paac-runtime-extension-prs.md',
  'src/app/api/paac/dify-flowise-provider-adapter/route.ts',
]

export function getDifyFlowiseProviderAdapterSummary(): DifyFlowiseProviderAdapterSummary {
  const catalog = listRuntimeProviderCatalog()
  const defaultOrchestratorReady = catalog.some((entry) => entry.adapterName === 'custom' || entry.adapterName === 'codex')
  const runtimePortReady = existsSync(join(process.cwd(), 'docs/paac-agent-runtime-port.md'))
  const providerContractReady = existsSync(join(process.cwd(), 'docs/paac-dify-flowise-provider-adapter.md'))
  const operatorGuideReady = existsSync(join(process.cwd(), 'docs/paac-dify-flowise-provider-adapter-operator.md'))
  const evidenceReady = existsSync(join(process.cwd(), 'docs/paac-dify-flowise-provider-adapter-evidence.md'))
  const wiringReady = false

  const checks: DifyFlowiseProviderAdapterCheck[] = [
    {
      id: 'default-orchestrator',
      title: 'Default orchestrator',
      target: 'Internal orchestrator should remain the default',
      status: defaultOrchestratorReady ? 'pass' : 'fail',
      current: defaultOrchestratorReady ? 'Default orchestrator path present' : 'Default orchestrator path missing',
      evidence: ['src/server/runtime-provider-catalog.ts'],
    },
    {
      id: 'runtime-port',
      title: 'Runtime port',
      target: 'Runtime port boundary should stay fixed',
      status: runtimePortReady ? 'pass' : 'fail',
      current: runtimePortReady ? 'Runtime port boundary present' : 'Runtime port boundary missing',
      evidence: ['docs/paac-agent-runtime-port.md'],
    },
    {
      id: 'provider-contract',
      title: 'Provider contract',
      target: 'Dify / Flowise provider contract should be documented',
      status: providerContractReady ? 'pass' : 'fail',
      current: providerContractReady ? 'Provider contract present' : 'Provider contract missing',
      evidence: ['docs/paac-dify-flowise-provider-adapter.md'],
    },
    {
      id: 'operator-guide',
      title: 'Operator guide',
      target: 'Field manual should be available',
      status: operatorGuideReady ? 'pass' : 'fail',
      current: operatorGuideReady ? 'Operator guide present' : 'Operator guide missing',
      evidence: ['docs/paac-dify-flowise-provider-adapter-operator.md'],
    },
    {
      id: 'evidence',
      title: 'Evidence ledger',
      target: 'Evidence ledger should be available',
      status: evidenceReady ? 'pass' : 'fail',
      current: evidenceReady ? 'Evidence ledger present' : 'Evidence ledger missing',
      evidence: ['docs/paac-dify-flowise-provider-adapter-evidence.md'],
    },
    {
      id: 'wiring',
      title: 'Provider wiring',
      target: 'Dify / Flowise provider wiring should not be mistaken as complete',
      status: 'warn',
      current: 'Provider wiring remains pending',
      evidence: ['src/app/api/paac/dify-flowise-provider-adapter/route.ts'],
    },
  ]

  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: 'pass' | 'warn' | 'fail' =
    failedSignals > 0 ? 'fail' : providerContractReady && operatorGuideReady && evidenceReady ? 'warn' : 'fail'

  return {
    defaultOrchestratorReady,
    runtimePortReady,
    providerContractReady,
    operatorGuideReady,
    evidenceReady,
    wiringReady,
    status,
    current: providerContractReady
      ? 'Dify / Flowise is standardized as a provider adapter; wiring remains pending.'
      : 'Dify / Flowise provider adapter docs are incomplete.',
    controls: [
      'Keep the internal orchestrator as the default path.',
      'Treat Dify / Flowise as external provider adapters only.',
      'Do not promote provider wiring into the core domain before an explicit trial.',
    ],
    evidence: [...CONTRACT_FILES, 'src/server/runtime-provider-catalog.ts'],
    checks,
  }
}

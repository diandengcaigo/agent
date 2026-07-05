import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { getDifyFlowiseProviderAdapterSummary } from './dify-flowise-provider-adapter'
import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface LlamaIndexRetrievalAdapterCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface LlamaIndexRetrievalAdapterSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  providerBoundaryReady: boolean
  retrievalContractReady: boolean
  operatorGuideReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: LlamaIndexRetrievalAdapterCheck[]
}

const CONTRACT_FILES = [
  'docs/paac-llamaindex-retrieval-adapter.md',
  'docs/paac-llamaindex-retrieval-adapter-gate.md',
  'docs/paac-llamaindex-retrieval-adapter-evidence.md',
  'docs/paac-llamaindex-retrieval-adapter-operator.md',
  'docs/paac-agent-runtime-port.md',
  'docs/paac-dify-flowise-provider-adapter.md',
  'docs/paac-runtime-extension-prs.md',
  'src/app/api/paac/llamaindex-retrieval-adapter/route.ts',
]

export function getLlamaIndexRetrievalAdapterSummary(): LlamaIndexRetrievalAdapterSummary {
  const catalog = listRuntimeProviderCatalog()
  const difyFlowise = getDifyFlowiseProviderAdapterSummary()
  const defaultOrchestratorReady = catalog.some((entry) => entry.adapterName === 'custom' || entry.adapterName === 'codex')
  const runtimePortReady = existsSync(join(process.cwd(), 'docs/paac-agent-runtime-port.md'))
  const providerBoundaryReady = difyFlowise.providerContractReady
  const retrievalContractReady = existsSync(join(process.cwd(), 'docs/paac-llamaindex-retrieval-adapter.md'))
  const operatorGuideReady = existsSync(join(process.cwd(), 'docs/paac-llamaindex-retrieval-adapter-operator.md'))
  const wiringReady = false

  const checks: LlamaIndexRetrievalAdapterCheck[] = [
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
      id: 'provider-boundary',
      title: 'Provider boundary',
      target: 'Dify / Flowise provider boundary should already be fixed',
      status: providerBoundaryReady ? 'pass' : 'fail',
      current: providerBoundaryReady ? 'Provider boundary present' : 'Provider boundary missing',
      evidence: ['docs/paac-dify-flowise-provider-adapter.md'],
    },
    {
      id: 'retrieval-contract',
      title: 'Retrieval contract',
      target: 'LlamaIndex retrieval contract should be documented',
      status: retrievalContractReady ? 'pass' : 'fail',
      current: retrievalContractReady ? 'Retrieval contract present' : 'Retrieval contract missing',
      evidence: ['docs/paac-llamaindex-retrieval-adapter.md'],
    },
    {
      id: 'operator-guide',
      title: 'Operator guide',
      target: 'Field manual should be available',
      status: operatorGuideReady ? 'pass' : 'fail',
      current: operatorGuideReady ? 'Operator guide present' : 'Operator guide missing',
      evidence: ['docs/paac-llamaindex-retrieval-adapter-operator.md'],
    },
    {
      id: 'wiring',
      title: 'Retrieval wiring',
      target: 'LlamaIndex retrieval wiring should not be mistaken as complete',
      status: 'warn',
      current: 'Retrieval wiring remains pending',
      evidence: ['src/app/api/paac/llamaindex-retrieval-adapter/route.ts'],
    },
  ]

  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: 'pass' | 'warn' | 'fail' =
    failedSignals > 0 ? 'fail' : retrievalContractReady && providerBoundaryReady && operatorGuideReady ? 'warn' : 'fail'

  return {
    defaultOrchestratorReady,
    runtimePortReady,
    providerBoundaryReady,
    retrievalContractReady,
    operatorGuideReady,
    wiringReady,
    status,
    current: retrievalContractReady
      ? 'LlamaIndex is standardized as a retrieval adapter; wiring remains pending.'
      : 'LlamaIndex retrieval adapter docs are incomplete.',
    controls: [
      'Keep the internal orchestrator as the default path.',
      'Treat LlamaIndex as an external retrieval adapter only.',
      'Do not promote retrieval wiring into the core domain before an explicit trial.',
    ],
    evidence: [...CONTRACT_FILES, 'src/server/runtime-provider-catalog.ts'],
    checks,
  }
}

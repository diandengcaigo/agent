import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface OpenAIAgentsSdkAdapterSummary {
  existingProviderPathsReady: boolean
  runtimePortReady: boolean
  langGraphContractReady: boolean
  contractReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

const CONTRACT_FILES = [
  'docs/paac-openai-agents-sdk-adapter.md',
  'docs/paac-openai-agents-sdk-adapter-gate.md',
  'docs/paac-openai-agents-sdk-adapter-evidence.md',
  'docs/paac-openai-agents-sdk-adapter-operator.md',
  'docs/paac-agent-runtime-port.md',
  'docs/paac-langgraph-adapter.md',
  'docs/paac-runtime-extension-prs.md',
]

export function getOpenAIAgentsSdkAdapterSummary(): OpenAIAgentsSdkAdapterSummary {
  const catalog = listRuntimeProviderCatalog()
  const existingProviderPathsReady = Boolean(
    catalog.find((entry) => entry.adapterName === 'custom') &&
      catalog.find((entry) => entry.adapterName === 'codex'),
  )
  const contractReady = CONTRACT_FILES.every((path) => existsSync(join(process.cwd(), path)))

  return {
    existingProviderPathsReady,
    runtimePortReady: existsSync(join(process.cwd(), 'docs/paac-agent-runtime-port.md')),
    langGraphContractReady: existsSync(join(process.cwd(), 'docs/paac-langgraph-adapter.md')),
    contractReady,
    wiringReady: false,
    status: contractReady && existingProviderPathsReady ? 'warn' : 'fail',
    current: contractReady
      ? 'OpenAI Agents SDK is standardized as a contract; wiring remains pending.'
      : 'OpenAI Agents SDK adapter contract docs are incomplete.',
    controls: [
      'Keep custom and codex provider paths available as the default route.',
      'Map SDK runs through the adapter contract only.',
      'Do not replace the current provider catalog with SDK wiring prematurely.',
    ],
    evidence: [
      ...CONTRACT_FILES,
      'src/server/runtime-provider-catalog.ts',
      'src/server/paac-enterprise-acceptance.ts',
      'src/server/paac-delivery-dossier.ts',
    ],
  }
}

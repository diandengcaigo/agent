import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { getLangGraphAdapterSummary } from './langgraph-adapter'
import { getOpenAIAgentsSdkAdapterSummary } from './openai-agents-sdk-adapter'
import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface A2ARuntimeGatewayCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface A2ARuntimeGatewaySummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayContractReady: boolean
  gatewayWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: A2ARuntimeGatewayCheck[]
}

const CONTRACT_FILES = [
  'docs/paac-a2a-runtime-gateway.md',
  'docs/paac-a2a-runtime-gateway-gate.md',
  'docs/paac-a2a-runtime-gateway-evidence.md',
  'docs/paac-a2a-runtime-gateway-operator.md',
  'docs/paac-agent-runtime-port.md',
  'docs/paac-langgraph-adapter.md',
  'docs/paac-openai-agents-sdk-adapter.md',
  'docs/paac-runtime-extension-prs.md',
]

export function getA2ARuntimeGatewaySummary(): A2ARuntimeGatewaySummary {
  const catalog = listRuntimeProviderCatalog()
  const langGraph = getLangGraphAdapterSummary()
  const openAIAgents = getOpenAIAgentsSdkAdapterSummary()
  const gatewayContractReady = CONTRACT_FILES.every((path) => existsSync(join(process.cwd(), path)))
  const defaultOrchestratorReady = catalog.some((entry) => entry.adapterName === 'custom' || entry.adapterName === 'codex')
  const runtimePortReady = existsSync(join(process.cwd(), 'docs/paac-agent-runtime-port.md'))
  const adapterStandardizationReady =
    langGraph.contractReady && openAIAgents.contractReady && langGraph.runtimePortReady && openAIAgents.runtimePortReady

  const checks: A2ARuntimeGatewayCheck[] = [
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
      id: 'adapter-standardization',
      title: 'Adapter standardization',
      target: 'LangGraph and OpenAI SDK contracts should remain visible',
      status: adapterStandardizationReady ? 'pass' : 'fail',
      current: adapterStandardizationReady ? 'Adapter contracts present' : 'Adapter contracts incomplete',
      evidence: ['docs/paac-langgraph-adapter.md', 'docs/paac-openai-agents-sdk-adapter.md'],
    },
    {
      id: 'gateway-contract',
      title: 'A2A gateway contract',
      target: 'A2A gateway contract should be documented',
      status: gatewayContractReady ? 'pass' : 'fail',
      current: gatewayContractReady ? 'A2A gateway contract present' : 'A2A gateway contract missing',
      evidence: ['docs/paac-a2a-runtime-gateway.md'],
    },
    {
      id: 'gateway-wiring',
      title: 'Gateway wiring',
      target: 'External A2A gateway wiring should not be mistaken as complete',
      status: 'warn',
      current: 'Gateway wiring remains pending',
      evidence: ['docs/paac-a2a-runtime-gateway-evidence.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: 'pass' | 'warn' | 'fail' =
    failedSignals > 0 ? 'fail' : gatewayContractReady && adapterStandardizationReady ? 'warn' : 'fail'

  return {
    defaultOrchestratorReady,
    runtimePortReady,
    adapterStandardizationReady,
    gatewayContractReady,
    gatewayWiringReady: false,
    status,
    current: gatewayContractReady
      ? 'A2A gateway is standardized as a contract; wiring remains pending.'
      : 'A2A gateway contract docs are incomplete.',
    controls: [
      'Keep the internal orchestrator as the default path.',
      'Treat A2A only as an external gateway contract.',
      'Do not promote gateway wiring into the core domain before it is explicitly trialed.',
    ],
    evidence: [...CONTRACT_FILES, 'src/server/runtime-provider-catalog.ts'],
    checks,
  }
}

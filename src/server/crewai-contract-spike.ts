import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { getA2ARuntimeGatewaySummary } from './a2a-runtime-gateway'
import { getLangGraphAdapterSummary } from './langgraph-adapter'
import { getOpenAIAgentsSdkAdapterSummary } from './openai-agents-sdk-adapter'
import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface CrewAIContractSpikeCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface CrewAIContractSpikeSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  crewAIContractReady: boolean
  crewAIWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: CrewAIContractSpikeCheck[]
}

const CONTRACT_FILES = [
  'docs/paac-crewai-contract-spike.md',
  'docs/paac-crewai-contract-spike-gate.md',
  'docs/paac-crewai-contract-spike-evidence.md',
  'docs/paac-crewai-contract-spike-operator.md',
  'docs/paac-agent-runtime-port.md',
  'docs/paac-langgraph-adapter.md',
  'docs/paac-openai-agents-sdk-adapter.md',
  'docs/paac-a2a-runtime-gateway.md',
  'docs/paac-runtime-extension-prs.md',
]

export function getCrewAIContractSpikeSummary(): CrewAIContractSpikeSummary {
  const catalog = listRuntimeProviderCatalog()
  const langGraph = getLangGraphAdapterSummary()
  const openAIAgents = getOpenAIAgentsSdkAdapterSummary()
  const a2aGateway = getA2ARuntimeGatewaySummary()
  const crewAIContractReady = CONTRACT_FILES.every((path) => existsSync(join(process.cwd(), path)))
  const defaultOrchestratorReady = catalog.some((entry) => entry.adapterName === 'custom' || entry.adapterName === 'codex')
  const runtimePortReady = existsSync(join(process.cwd(), 'docs/paac-agent-runtime-port.md'))
  const adapterStandardizationReady =
    langGraph.contractReady && openAIAgents.contractReady && langGraph.runtimePortReady && openAIAgents.runtimePortReady
  const gatewayBoundaryReady = a2aGateway.gatewayContractReady

  const checks: CrewAIContractSpikeCheck[] = [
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
      id: 'gateway-boundary',
      title: 'Gateway boundary',
      target: 'A2A gateway contract should stay visible',
      status: gatewayBoundaryReady ? 'pass' : 'fail',
      current: gatewayBoundaryReady ? 'Gateway boundary present' : 'Gateway boundary missing',
      evidence: ['docs/paac-a2a-runtime-gateway.md'],
    },
    {
      id: 'crewai-contract',
      title: 'CrewAI contract',
      target: 'CrewAI contract spike should be documented',
      status: crewAIContractReady ? 'pass' : 'fail',
      current: crewAIContractReady ? 'CrewAI contract spike documented' : 'CrewAI contract spike missing',
      evidence: ['docs/paac-crewai-contract-spike.md'],
    },
    {
      id: 'crewai-wiring',
      title: 'CrewAI wiring',
      target: 'CrewAI trial wiring should not be mistaken as complete',
      status: 'warn',
      current: 'CrewAI wiring remains pending',
      evidence: ['docs/paac-crewai-contract-spike-evidence.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: 'pass' | 'warn' | 'fail' =
    failedSignals > 0 ? 'fail' : crewAIContractReady && adapterStandardizationReady && gatewayBoundaryReady ? 'warn' : 'fail'

  return {
    defaultOrchestratorReady,
    runtimePortReady,
    adapterStandardizationReady,
    gatewayBoundaryReady,
    crewAIContractReady,
    crewAIWiringReady: false,
    status,
    current: crewAIContractReady
      ? 'CrewAI is standardized as a contract spike; wiring remains pending.'
      : 'CrewAI contract spike docs are incomplete.',
    controls: [
      'Keep the internal orchestrator as the default path.',
      'Treat CrewAI only as an isolated spike contract.',
      'Do not promote CrewAI wiring into the core domain before an explicit trial.',
    ],
    evidence: [...CONTRACT_FILES, 'src/server/runtime-provider-catalog.ts'],
    checks,
  }
}

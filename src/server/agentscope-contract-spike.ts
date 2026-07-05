import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { getA2ARuntimeGatewaySummary } from './a2a-runtime-gateway'
import { getLangGraphAdapterSummary } from './langgraph-adapter'
import { getOpenAIAgentsSdkAdapterSummary } from './openai-agents-sdk-adapter'
import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface AgentScopeContractSpikeCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface AgentScopeContractSpikeSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  agentScopeContractReady: boolean
  agentScopeWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: AgentScopeContractSpikeCheck[]
}

const CONTRACT_FILES = [
  'docs/paac-agentscope-contract-spike.md',
  'docs/paac-agentscope-contract-spike-gate.md',
  'docs/paac-agentscope-contract-spike-evidence.md',
  'docs/paac-agentscope-contract-spike-operator.md',
  'docs/paac-agent-runtime-port.md',
  'docs/paac-langgraph-adapter.md',
  'docs/paac-openai-agents-sdk-adapter.md',
  'docs/paac-a2a-runtime-gateway.md',
  'docs/paac-runtime-extension-prs.md',
]

export function getAgentScopeContractSpikeSummary(): AgentScopeContractSpikeSummary {
  const catalog = listRuntimeProviderCatalog()
  const langGraph = getLangGraphAdapterSummary()
  const openAIAgents = getOpenAIAgentsSdkAdapterSummary()
  const a2aGateway = getA2ARuntimeGatewaySummary()
  const agentScopeContractReady = CONTRACT_FILES.every((path) => existsSync(join(process.cwd(), path)))
  const defaultOrchestratorReady = catalog.some((entry) => entry.adapterName === 'custom' || entry.adapterName === 'codex')
  const runtimePortReady = existsSync(join(process.cwd(), 'docs/paac-agent-runtime-port.md'))
  const adapterStandardizationReady =
    langGraph.contractReady && openAIAgents.contractReady && langGraph.runtimePortReady && openAIAgents.runtimePortReady
  const gatewayBoundaryReady = a2aGateway.gatewayContractReady

  const checks: AgentScopeContractSpikeCheck[] = [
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
      id: 'agentscope-contract',
      title: 'AgentScope contract',
      target: 'AgentScope contract spike should be documented',
      status: agentScopeContractReady ? 'pass' : 'fail',
      current: agentScopeContractReady ? 'AgentScope contract spike documented' : 'AgentScope contract spike missing',
      evidence: ['docs/paac-agentscope-contract-spike.md'],
    },
    {
      id: 'agentscope-wiring',
      title: 'AgentScope wiring',
      target: 'AgentScope trial wiring should not be mistaken as complete',
      status: 'warn',
      current: 'AgentScope wiring remains pending',
      evidence: ['docs/paac-agentscope-contract-spike-evidence.md'],
    },
  ]

  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: 'pass' | 'warn' | 'fail' =
    failedSignals > 0 ? 'fail' : agentScopeContractReady && adapterStandardizationReady && gatewayBoundaryReady ? 'warn' : 'fail'

  return {
    defaultOrchestratorReady,
    runtimePortReady,
    adapterStandardizationReady,
    gatewayBoundaryReady,
    agentScopeContractReady,
    agentScopeWiringReady: false,
    status,
    current: agentScopeContractReady
      ? 'AgentScope is standardized as a contract spike; wiring remains pending.'
      : 'AgentScope contract spike docs are incomplete.',
    controls: [
      'Keep the internal orchestrator as the default path.',
      'Treat AgentScope only as an isolated spike contract.',
      'Do not promote AgentScope wiring into the core domain before an explicit trial.',
    ],
    evidence: [...CONTRACT_FILES, 'src/server/runtime-provider-catalog.ts'],
    checks,
  }
}

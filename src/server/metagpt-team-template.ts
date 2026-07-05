import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { getAgentScopeContractSpikeSummary } from './agentscope-contract-spike'
import { getA2ARuntimeGatewaySummary } from './a2a-runtime-gateway'
import { getLangGraphAdapterSummary } from './langgraph-adapter'
import { getOpenAIAgentsSdkAdapterSummary } from './openai-agents-sdk-adapter'
import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface MetaGPTTeamTemplateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface MetaGPTTeamTemplateSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  contractSpikeReady: boolean
  metaGPTTemplateReady: boolean
  metaGPTWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: MetaGPTTeamTemplateCheck[]
}

const CONTRACT_FILES = [
  'docs/paac-metagpt-team-template.md',
  'docs/paac-metagpt-team-template-gate.md',
  'docs/paac-metagpt-team-template-evidence.md',
  'docs/paac-metagpt-team-template-operator.md',
  'docs/paac-agent-runtime-port.md',
  'docs/paac-langgraph-adapter.md',
  'docs/paac-openai-agents-sdk-adapter.md',
  'docs/paac-a2a-runtime-gateway.md',
  'docs/paac-agentscope-contract-spike.md',
  'docs/paac-runtime-extension-prs.md',
]

export function getMetaGPTTeamTemplateSummary(): MetaGPTTeamTemplateSummary {
  const catalog = listRuntimeProviderCatalog()
  const langGraph = getLangGraphAdapterSummary()
  const openAIAgents = getOpenAIAgentsSdkAdapterSummary()
  const a2aGateway = getA2ARuntimeGatewaySummary()
  const agentScope = getAgentScopeContractSpikeSummary()
  const metaGPTTemplateReady = CONTRACT_FILES.every((path) => existsSync(join(process.cwd(), path)))
  const defaultOrchestratorReady = catalog.some((entry) => entry.adapterName === 'custom' || entry.adapterName === 'codex')
  const runtimePortReady = existsSync(join(process.cwd(), 'docs/paac-agent-runtime-port.md'))
  const adapterStandardizationReady =
    langGraph.contractReady && openAIAgents.contractReady && langGraph.runtimePortReady && openAIAgents.runtimePortReady
  const gatewayBoundaryReady = a2aGateway.gatewayContractReady
  const contractSpikeReady = agentScope.agentScopeContractReady

  const checks: MetaGPTTeamTemplateCheck[] = [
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
      id: 'contract-spike',
      title: 'Contract spike boundary',
      target: 'AgentScope contract spike should already be documented',
      status: contractSpikeReady ? 'pass' : 'fail',
      current: contractSpikeReady ? 'AgentScope contract spike present' : 'AgentScope contract spike missing',
      evidence: ['docs/paac-agentscope-contract-spike.md'],
    },
    {
      id: 'metagpt-template',
      title: 'MetaGPT team template',
      target: 'MetaGPT team template should be documented',
      status: metaGPTTemplateReady ? 'pass' : 'fail',
      current: metaGPTTemplateReady ? 'MetaGPT team template present' : 'MetaGPT team template missing',
      evidence: ['docs/paac-metagpt-team-template.md'],
    },
    {
      id: 'metagpt-wiring',
      title: 'MetaGPT wiring',
      target: 'MetaGPT trial wiring should not be mistaken as complete',
      status: 'warn',
      current: 'MetaGPT wiring remains pending',
      evidence: ['docs/paac-metagpt-team-template-evidence.md'],
    },
  ]

  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: 'pass' | 'warn' | 'fail' =
    failedSignals > 0 ? 'fail' : metaGPTTemplateReady && adapterStandardizationReady && gatewayBoundaryReady && contractSpikeReady ? 'warn' : 'fail'

  return {
    defaultOrchestratorReady,
    runtimePortReady,
    adapterStandardizationReady,
    gatewayBoundaryReady,
    contractSpikeReady,
    metaGPTTemplateReady,
    metaGPTWiringReady: false,
    status,
    current: metaGPTTemplateReady
      ? 'MetaGPT is standardized as a team template; wiring remains pending.'
      : 'MetaGPT team template docs are incomplete.',
    controls: [
      'Keep the internal orchestrator as the default path.',
      'Treat MetaGPT only as a team-template spike.',
      'Do not promote MetaGPT wiring into the core domain before an explicit trial.',
    ],
    evidence: [...CONTRACT_FILES, 'src/server/runtime-provider-catalog.ts'],
    checks,
  }
}

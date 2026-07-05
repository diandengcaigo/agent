import { getA2ARuntimeGatewaySummary } from './a2a-runtime-gateway'
import { getAgentRuntimePortSummary } from './agent-runtime-port-summary'
import { getLangGraphAdapterSummary } from './langgraph-adapter'
import { getOpenAIAgentsSdkAdapterSummary } from './openai-agents-sdk-adapter'

export type RuntimeWiringTrialStatus = 'pass' | 'warn' | 'fail'

export interface RuntimeWiringTrialCheck {
  id: string
  title: string
  target: string
  status: RuntimeWiringTrialStatus
  current: string
  evidence: string[]
}

export interface RuntimeWiringTrialSummary {
  selectedPilot: 'langgraph'
  runtimePortReady: boolean
  langGraphReady: boolean
  openAIAgentsReady: boolean
  a2aGatewayReady: boolean
  trialReady: boolean
  status: RuntimeWiringTrialStatus
  current: string
  controls: string[]
  evidence: string[]
  evidenceOutput: string[]
  runnableChecklist: RuntimeWiringTrialCheck[]
  trialGate: {
    ready: boolean
    current: string
    blockers: string[]
  }
  checks: RuntimeWiringTrialCheck[]
}

export function getRuntimeWiringTrialSummary(): RuntimeWiringTrialSummary {
  const runtimePort = getAgentRuntimePortSummary()
  const langGraph = getLangGraphAdapterSummary()
  const openAIAgents = getOpenAIAgentsSdkAdapterSummary()
  const a2aGateway = getA2ARuntimeGatewaySummary()

  const runtimePortReady = runtimePort.runtimeCatalogReady && runtimePort.managementSurfaceReady
  const langGraphReady = langGraph.contractReady && langGraph.runtimePortReady
  const openAIAgentsReady = openAIAgents.contractReady && openAIAgents.runtimePortReady
  const a2aGatewayReady = a2aGateway.gatewayContractReady && a2aGateway.adapterStandardizationReady
  const selectedPilot: RuntimeWiringTrialSummary['selectedPilot'] = 'langgraph'
  const trialReady = runtimePortReady && langGraphReady
  const runnableChecklist: RuntimeWiringTrialCheck[] = [
    {
      id: 'runtime-port',
      title: 'Runtime port boundary',
      target: 'The pilot should stay attached to the existing runtime port boundary',
      status: runtimePortReady ? 'pass' : 'warn',
      current: runtimePortReady ? 'Runtime port boundary is visible' : 'Runtime port boundary is incomplete',
      evidence: runtimePort.evidence,
    },
    {
      id: 'langgraph-pilot',
      title: 'LangGraph pilot contract',
      target: 'Use LangGraph as the first concrete runtime wiring pilot',
      status: langGraph.contractReady && langGraph.runtimePortReady ? 'pass' : 'warn',
      current: langGraph.contractReady && langGraph.runtimePortReady
        ? 'LangGraph pilot contract is ready'
        : 'LangGraph pilot contract still needs coverage',
      evidence: langGraph.evidence,
    },
    {
      id: 'pilot-gate',
      title: 'Pilot gate',
      target: 'The minimal pilot is runnable when runtime port and LangGraph contract are both ready',
      status: trialReady ? 'pass' : 'warn',
      current: trialReady ? 'LangGraph pilot can begin' : 'LangGraph pilot remains gated by contract coverage',
      evidence: [
        'docs/paac-runtime-wiring-trial.md',
        'docs/paac-follow-up-program.md',
        'src/server/agent-runtime-port-summary.ts',
        'src/server/langgraph-adapter.ts',
      ],
    },
  ]

  const checks: RuntimeWiringTrialCheck[] = [
    {
      id: 'runtime-port',
      title: 'Runtime port boundary',
      target: 'Trial should stay attached to the existing runtime port boundary',
      status: runtimePortReady ? 'pass' : 'warn',
      current: runtimePortReady ? 'Runtime port boundary is visible' : 'Runtime port boundary is incomplete',
      evidence: runtimePort.evidence,
    },
    {
      id: 'langgraph-contract',
      title: 'LangGraph contract',
      target: 'LangGraph should remain a standardized contract before wiring',
      status: langGraph.contractReady ? 'pass' : 'warn',
      current: langGraph.contractReady ? 'LangGraph contract docs present' : 'LangGraph contract docs incomplete',
      evidence: langGraph.evidence,
    },
    {
      id: 'openai-agents-contract',
      title: 'OpenAI Agents SDK contract',
      target: 'OpenAI Agents SDK should remain a standardized contract before wiring',
      status: openAIAgents.contractReady ? 'pass' : 'warn',
      current: openAIAgents.contractReady
        ? 'OpenAI Agents SDK contract docs present'
        : 'OpenAI Agents SDK contract docs incomplete',
      evidence: openAIAgents.evidence,
    },
    {
      id: 'a2a-gateway-contract',
      title: 'A2A gateway contract',
      target: 'A2A should stay as a separate gateway trial',
      status: a2aGateway.gatewayContractReady ? 'pass' : 'warn',
      current: a2aGateway.gatewayContractReady
        ? 'A2A gateway contract docs present'
        : 'A2A gateway contract docs incomplete',
      evidence: a2aGateway.evidence,
    },
    {
      id: 'trial-state',
      title: 'Trial readiness',
      target: 'At least one runtime trial must be ready before wiring begins',
      status: trialReady ? 'pass' : 'warn',
      current: trialReady ? 'Runtime wiring trial can begin' : 'Runtime wiring trial still needs contract coverage',
      evidence: [
        'docs/paac-runtime-wiring-trial.md',
        'docs/paac-follow-up-program.md',
        'docs/paac-follow-up-watchlist.md',
      ],
    },
  ]

  const failedSignals = checks.filter((check) => check.status === 'fail').length
  const status: RuntimeWiringTrialStatus = failedSignals > 0 ? 'fail' : trialReady ? 'pass' : 'warn'

  return {
    selectedPilot,
    runtimePortReady,
    langGraphReady,
    openAIAgentsReady,
    a2aGatewayReady,
    trialReady,
    status,
    current: trialReady
      ? 'LangGraph pilot is ready to start from the existing runtime port boundary.'
      : 'LangGraph pilot remains gated by contract coverage.',
    controls: [
      'Keep the built-in orchestrator as the default path.',
      'Trial one runtime at a time, and keep all other runtimes as contracts only.',
      'Promote LangGraph into wiring only after explicit trial evidence is recorded.',
    ],
    evidence: [
      'docs/paac-runtime-wiring-trial.md',
      'docs/paac-follow-up-program.md',
      'docs/paac-follow-up-watchlist.md',
      'src/server/agent-runtime-port-summary.ts',
      'src/server/langgraph-adapter.ts',
      'src/server/openai-agents-sdk-adapter.ts',
      'src/server/a2a-runtime-gateway.ts',
    ],
    evidenceOutput: [
      'docs/paac-runtime-wiring-trial.md',
      'docs/paac-follow-up-program.md',
      'src/server/agent-runtime-port-summary.ts',
      'src/server/langgraph-adapter.ts',
    ],
    runnableChecklist,
    trialGate: {
      ready: trialReady,
      current: trialReady ? 'LangGraph pilot gate passed' : 'LangGraph pilot gate is still blocked',
      blockers: trialReady ? [] : ['Runtime port boundary or LangGraph contract is still incomplete.'],
    },
    checks,
  }
}

import { AgentNetworkService, type AgentProfile, type DelegationRecord } from './agent-network/agent-network-service'
import { AutonomyGuardService, type Action, type ActionAssessment } from './autonomy/autonomy-guard-service'
import { ContextFabricService, type SearchResult, type ContextSource } from './context/context-fabric-service'
import { CausalityReplayService, type TraceEvent, type CausalityGraph } from './replay/causality-replay-service'
import { type Workflow } from './workflow/workflow-adapter'
import { WorkflowService } from './workflow/workflow-service'
import { costMeter, type UsageRecord, type CostSummary, type AggregatedCost } from './billing/cost-meter'

type WorkflowStatusSnapshot = Workflow | null

let seeded = false

const agentNetwork = new AgentNetworkService()
const contextFabric = new ContextFabricService()
const autonomyGuard = new AutonomyGuardService()
const replayService = new CausalityReplayService()
const workflowService = new WorkflowService()

const state = {
  agentNetwork,
  contextFabric,
  autonomyGuard,
  replayService,
  workflowService,
  costMeter,
  sampleTaskId: 'v6-demo-task',
  sampleRunId: 'v6-demo-run',
  lastSearchQuery: 'V6',
  lastSearchResults: [] as SearchResult[],
  lastAssessments: [] as ActionAssessment[],
  lastReplayGraph: null as CausalityGraph | null,
  lastReplayOutputs: [] as Record<string, unknown>[],
  activeWorkflowId: '' as string,
  activeWorkflow: null as WorkflowStatusSnapshot,
}

export function seedV6ControlPlane(): void {
  if (seeded) return
  seeded = true

  const planner = agentNetwork.registerAgent('Planner', [
    { name: 'plan', version: '1.0.0', riskLevel: 'low', permissions: ['fs_read'] },
  ], { trustLevel: 'high' })
  const reviewer = agentNetwork.registerAgent('Reviewer', [
    { name: 'review', version: '1.0.0', riskLevel: 'medium', permissions: ['fs_read', 'fs_write'] },
  ], { trustLevel: 'medium', status: 'busy' })
  const executor = agentNetwork.registerAgent('Executor', [
    { name: 'execute', version: '1.0.0', riskLevel: 'high', permissions: ['bash', 'network'] },
  ], { trustLevel: 'low', status: 'online' })

  agentNetwork.delegateTask(state.sampleTaskId, planner.id, reviewer.id, 'Initial review path')
  agentNetwork.delegateTask(state.sampleTaskId, reviewer.id, executor.id, 'Escalated for execution')

  const projectSource = contextFabric.registerSource('org-demo', 'project', { title: 'V6 Demo Project' })
  const runSource = contextFabric.registerSource('org-demo', 'run', { title: 'V6 Demo Run' })
  const knowledgeSource = contextFabric.registerSource('org-demo', 'knowledge', { title: 'V6 Knowledge Base' })

  contextFabric.indexContent(projectSource.id, 'V6 control plane keeps agents, guardrails, and workflows visible.', 'org-demo')
  contextFabric.indexContent(runSource.id, 'Run v6-demo-run references workflow, replay, and settlement evidence.', 'org-demo')
  contextFabric.indexContent(knowledgeSource.id, 'Context fabric supports search across project, run, and knowledge sources.', 'org-demo')

  seedReplayGraph()
  seedWorkflow()
  seedCostMeter()

  state.lastSearchResults = contextFabric.search(state.lastSearchQuery, { orgId: 'org-demo' })
  state.activeWorkflow = workflowService.getStatus(state.activeWorkflowId)
}

function seedReplayGraph(): void {
  const events: TraceEvent[] = [
    {
      id: 'evt-root',
      runId: state.sampleRunId,
      type: 'run.started',
      timestamp: '2026-07-12T00:00:00.000Z',
      output: { status: 'started' },
    },
    {
      id: 'evt-step-1',
      runId: state.sampleRunId,
      parentId: 'evt-root',
      type: 'workflow.step.completed',
      timestamp: '2026-07-12T00:00:10.000Z',
      output: { status: 'completed', step: 'plan' },
    },
    {
      id: 'evt-step-2',
      runId: state.sampleRunId,
      parentId: 'evt-step-1',
      type: 'workflow.step.completed',
      timestamp: '2026-07-12T00:00:20.000Z',
      output: { status: 'completed', step: 'execute' },
    },
  ]

  for (const event of events) {
    void replayService.recordEvent(event)
  }
  state.lastReplayGraph = null
  state.lastReplayOutputs = []
}

function seedWorkflow(): void {
  workflowService.registerStepHandler('prepare', async (step) => ({
    step: step.label,
    prepared: true,
    input: step.input,
  }))
  workflowService.registerStepHandler('review', async (step) => ({
    step: step.label,
    reviewed: true,
    input: step.input,
  }))
  workflowService.registerStepHandler('compensate:prepare', async () => undefined)
  workflowService.registerStepHandler('compensate:review', async () => undefined)

  const workflow = workflowService.createWorkflow('v6-workflow-run', [
    { type: 'action', label: 'prepare', input: { topic: 'V6' } },
    { type: 'action', label: 'review', input: { topic: 'V6' } },
  ])
  state.activeWorkflowId = workflow.id
}

function seedCostMeter(): void {
  costMeter.recordUsage('tenant-demo', 'project-demo', 'agent-demo', 'llm', 1200, 0.85)
  costMeter.recordUsage('tenant-demo', 'project-demo', 'agent-demo', 'storage', 400, 0.15)
  costMeter.recordUsage('tenant-demo', 'project-demo', 'agent-demo', 'network', 80, 0.05)
}

export function getAgentNetworkSnapshot(): {
  agents: AgentProfile[]
  delegationChain: DelegationRecord[]
  sampleTaskId: string
} {
  seedV6ControlPlane()
  return {
    agents: agentNetwork.listAgents(),
    delegationChain: agentNetwork.getDelegationChain(state.sampleTaskId),
    sampleTaskId: state.sampleTaskId,
  }
}

export function registerV6Agent(name: string, capabilityNames: string[], trustLevel: AgentProfile['trustLevel'] = 'low'): AgentProfile {
  seedV6ControlPlane()
  return agentNetwork.registerAgent(
    name,
    capabilityNames.map((capability) => ({
      name: capability,
      version: '1.0.0',
      riskLevel: capability.includes('deploy') || capability.includes('execute') ? 'high' : 'low',
      permissions: capability.includes('deploy') || capability.includes('execute') ? ['bash'] : ['fs_read'],
    })),
    { trustLevel },
  )
}

export function delegateV6Task(taskId: string, fromAgentId: string, toAgentId: string, reason?: string): DelegationRecord {
  seedV6ControlPlane()
  state.sampleTaskId = taskId
  return agentNetwork.delegateTask(taskId, fromAgentId, toAgentId, reason)
}

export function getContextFabricSnapshot(query?: string): {
  sources: ContextSource[]
  results: SearchResult[]
  query: string
} {
  seedV6ControlPlane()
  const q = query ?? state.lastSearchQuery
  const results = contextFabric.search(q, { orgId: 'org-demo' })
  state.lastSearchQuery = q
  state.lastSearchResults = results
  return {
    sources: contextFabric.listSources(),
    results,
    query: q,
  }
}

export function addContextSource(type: 'project' | 'run' | 'knowledge' | 'memory', content: string, metadata?: Record<string, unknown>): ContextSource {
  seedV6ControlPlane()
  const source = contextFabric.registerSource(`org-demo-${type}`, type, metadata)
  contextFabric.indexContent(source.id, content, 'org-demo')
  return source
}

export async function assessV6Action(action: Action): Promise<ActionAssessment> {
  seedV6ControlPlane()
  const assessment = await autonomyGuard.assessAction(action)
  state.lastAssessments = [assessment, ...state.lastAssessments].slice(0, 10)
  return assessment
}

export async function approveV6Action(action: Action, approver: string): Promise<ActionAssessment> {
  seedV6ControlPlane()
  const assessment = await autonomyGuard.approve(action, approver)
  state.lastAssessments = [assessment, ...state.lastAssessments].slice(0, 10)
  return assessment
}

export async function denyV6Action(action: Action, reason: string): Promise<ActionAssessment> {
  seedV6ControlPlane()
  const assessment = await autonomyGuard.deny(action, reason)
  state.lastAssessments = [assessment, ...state.lastAssessments].slice(0, 10)
  return assessment
}

export async function escalateV6Action(action: Action): Promise<ActionAssessment> {
  seedV6ControlPlane()
  const assessment = await autonomyGuard.escalate(action)
  state.lastAssessments = [assessment, ...state.lastAssessments].slice(0, 10)
  return assessment
}

export function getV6GuardAssessments(): ActionAssessment[] {
  seedV6ControlPlane()
  return state.lastAssessments
}

export function recordV6TraceEvent(event: TraceEvent): void {
  seedV6ControlPlane()
  void replayService.recordEvent(event)
}

export async function replayV6Run(runId: string): Promise<Record<string, unknown>[]> {
  seedV6ControlPlane()
  const outputs = await replayService.replayRun(runId)
  return outputs
}

export async function getV6ReplayState(): Promise<{ runId: string; graph: CausalityGraph | null; outputs: Record<string, unknown>[] }> {
  seedV6ControlPlane()
  try {
    const graph = await replayService.getCausalityGraph(state.sampleRunId)
    const outputs = await replayService.replayRun(state.sampleRunId)
    state.lastReplayGraph = graph
    state.lastReplayOutputs = outputs
  } catch {
    // keep previous snapshot if replay data has not been initialized yet
  }

  return {
    runId: state.sampleRunId,
    graph: state.lastReplayGraph,
    outputs: state.lastReplayOutputs,
  }
}

export function getWorkflowSnapshot(): WorkflowStatusSnapshot {
  seedV6ControlPlane()
  try {
    state.activeWorkflow = workflowService.getStatus(state.activeWorkflowId)
  } catch {
    state.activeWorkflow = null
  }
  return state.activeWorkflow
}

export function createV6Workflow(): Workflow {
  seedV6ControlPlane()
  const workflow = workflowService.createWorkflow(`run-${Date.now()}`, [
    { type: 'action', label: 'prepare', input: { topic: 'v6' } },
    { type: 'action', label: 'review', input: { topic: 'v6' } },
  ])
  state.activeWorkflowId = workflow.id
  state.activeWorkflow = workflow
  return workflow
}

export async function startV6Workflow(): Promise<Workflow> {
  seedV6ControlPlane()
  const workflow = workflowService.getStatus(state.activeWorkflowId)
  for (const step of workflow.steps) {
    if (step.status === 'pending') {
      await workflowService.executeStep(step.id)
    }
  }
  const updated = workflowService.getStatus(state.activeWorkflowId)
  state.activeWorkflow = updated
  return updated
}

export function pauseV6Workflow(): Workflow {
  seedV6ControlPlane()
  const workflow = workflowService.pauseWorkflow(state.activeWorkflowId)
  state.activeWorkflow = workflow
  return workflow
}

export function resumeV6Workflow(): Workflow {
  seedV6ControlPlane()
  const workflow = workflowService.resumeWorkflow(state.activeWorkflowId)
  state.activeWorkflow = workflow
  return workflow
}

export async function compensateV6Workflow(): Promise<Workflow> {
  seedV6ControlPlane()
  const workflow = await workflowService.compensate(state.activeWorkflowId)
  state.activeWorkflow = workflow
  return workflow
}

export function getCostSnapshot(tenantId = 'tenant-demo', projectId = 'project-demo', agentId = 'agent-demo'): {
  tenantSummary: CostSummary | null
  projectSummary: CostSummary | null
  agentSummary: CostSummary | null
  attribution: AggregatedCost[]
  records: UsageRecord[]
} {
  seedV6ControlPlane()
  const now = Date.now()
  const from = now - 7 * 24 * 60 * 60 * 1000
  const to = now + 1000

  const safe = <T>(fn: () => T): T | null => {
    try {
      return fn()
    } catch {
      return null
    }
  }

  return {
    tenantSummary: safe(() => costMeter.getTenantCost(tenantId, from, to)),
    projectSummary: safe(() => costMeter.getProjectCost(projectId, from, to)),
    agentSummary: safe(() => costMeter.getAgentCost(agentId, from, to)),
    attribution: costMeter.getAttribution('project', from, to),
    records: costMeter.getAllRecords(),
  }
}

export function recordV6Usage(
  tenantId: string,
  projectId: string,
  agentId: string,
  resource: string,
  amount: number,
  cost: number,
): UsageRecord {
  seedV6ControlPlane()
  return costMeter.recordUsage(tenantId, projectId, agentId, resource, amount, cost)
}

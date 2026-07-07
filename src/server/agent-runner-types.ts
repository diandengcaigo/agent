import type { AgentHandoffRequest, AgentTaskStatusToolReport, TaskResultReport } from '@/shared/types'

export interface RunArgs {
  agentId: string
  conversationId: string
  triggerMessageId: string
  parentRunId?: string
  /** 子 agent 调度时覆盖 prompt（外部 prompt，由 Orchestrator 构造） */
  overridePrompt?: string
  /** 覆盖 system prompt（Orchestrator 不同 stage 用不同 prompt） */
  overrideSystemPrompt?: string
  /** 覆盖工具集（Orchestrator aggregate 阶段不带 plan_tasks） */
  overrideToolNames?: string[]
  /** 子任务运行必须通过 report_task_result 显式上报语义结果 */
  requireTaskReport?: boolean
  /** 父 run 的 AbortSignal — 用于级联中止：parent abort → child abort */
  parentSignal?: AbortSignal
  /** Orchestrator child task bookkeeping; only set for dispatched sub-task runs. */
  dispatchTaskRowId?: string
  childTaskContext?: ChildTaskContext
}

export interface RunResult {
  runId: string
  status: 'complete' | 'failed' | 'aborted' | 'cancelled' | 'finalized'
  error?: string
  artifactIds: string[]
  outputMessageIds: string[]
  outputArtifacts: Record<string, string>
  taskReport?: TaskResultReport
  taskStatusReport?: AgentTaskStatusToolReport
}

export interface RunExecutionResult {
  artifactIds: string[]
  outputMessageIds: string[]
  outputArtifacts: Record<string, string>
  taskReport?: TaskResultReport
  taskStatusReport?: AgentTaskStatusToolReport
}

export interface ChildTaskContext {
  conversationId: string
  parentRunId: string
  childRunId: string
  taskId: string
  agentId: string
  lineage: string[]
  handoffDepth: number
  workspaceId: string
  currentBlockers: string[]
  autoDispatchEnabled: boolean
  allowedAutoDispatchKinds: Array<'read_only' | 'artifact_only'>
  maxHandoffDepth: number
  agents: Array<{
    id: string
    name: string
    isOrchestrator: boolean
    capabilities: string[]
    toolNames: string[]
  }>
}

export interface MaterializedHandoff {
  request: AgentHandoffRequest
  targetResolution: AgentTargetResolution
  registryUnknowns: {
    capabilities: string[]
    tools: string[]
    permissions: string[]
    actions: string[]
  }
}

export type AgentTargetResolution =
  | { status: 'resolved'; agentId: string }
  | { status: 'missing' }
  | { status: 'unknown'; mention: string }
  | { status: 'ambiguous'; candidateIds: string[] }
  | { status: 'orchestrator' }

export type HandoffTargetOutcome =
  | { action: 'continue'; forcePending?: boolean; forceHighRisk?: boolean }
  | { action: 'reject'; reason: string }
  | { action: 'replan'; reason: string }

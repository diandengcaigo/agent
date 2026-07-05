import { toolRegistry } from '@/server/tools/registry'

export type PaacToolRiskLevel = 'low' | 'medium' | 'high'

export interface PaacToolSliceEntry {
  name: string
  title: string
  description: string
  riskLevel: PaacToolRiskLevel
  autoDispatchEligible: boolean
  category: 'read' | 'report' | 'workspace' | 'simulation' | 'publish' | 'shell' | 'task'
  rationale: string
}

export interface PaacToolSliceSummary {
  total: number
  lowRisk: number
  mediumRisk: number
  highRisk: number
  autoDispatchEligible: number
}

export interface PaacToolSlice {
  summary: PaacToolSliceSummary
  lowRiskTools: PaacToolSliceEntry[]
  guardedTools: PaacToolSliceEntry[]
}

const TOOL_SLICE: Array<Omit<PaacToolSliceEntry, 'description' | 'title'> & { title?: string; description?: string }> = [
  {
    name: 'read_artifact',
    title: 'Read Artifact',
    description: 'Read full content of an existing artifact in the current conversation.',
    riskLevel: 'low',
    autoDispatchEligible: true,
    category: 'read',
    rationale: 'Read-only artifact access does not mutate state and is safe to auto-dispatch.',
  },
  {
    name: 'read_attachment',
    title: 'Read Attachment',
    description: 'Read an attachment or inline file from the current workspace context.',
    riskLevel: 'low',
    autoDispatchEligible: true,
    category: 'read',
    rationale: 'Read-only attachment access is non-destructive.',
  },
  {
    name: 'fs_list',
    title: 'List Workspace',
    description: 'List files and directories in the current workspace.',
    riskLevel: 'low',
    autoDispatchEligible: true,
    category: 'read',
    rationale: 'Directory listing is read-only and bounded by the workspace sandbox.',
  },
  {
    name: 'fs_read',
    title: 'Read File',
    description: 'Read file contents from the current workspace.',
    riskLevel: 'low',
    autoDispatchEligible: true,
    category: 'read',
    rationale: 'Workspace reads are non-destructive and bounded by sandbox rules.',
  },
  {
    name: 'plan_tasks',
    title: 'Plan Tasks',
    description: 'Create or update a task plan for the current conversation.',
    riskLevel: 'low',
    autoDispatchEligible: true,
    category: 'task',
    rationale: 'Planning is advisory and does not mutate workspace state.',
  },
  {
    name: 'report_task_status',
    title: 'Report Task Status',
    description: 'Report progress, blockers, or handoff requests for the current sub-task.',
    riskLevel: 'low',
    autoDispatchEligible: true,
    category: 'report',
    rationale: 'Status reporting is informational and does not change persistent project state directly.',
  },
  {
    name: 'report_task_result',
    title: 'Report Task Result',
    description: 'Report the final result for a completed task.',
    riskLevel: 'low',
    autoDispatchEligible: true,
    category: 'report',
    rationale: 'Final reporting is a terminal summary action, not a workspace mutation.',
  },
  {
    name: 'ask_user',
    title: 'Ask User',
    description: 'Ask the human operator for clarification or approval.',
    riskLevel: 'low',
    autoDispatchEligible: true,
    category: 'report',
    rationale: 'Human clarification is safe and often required before higher-risk actions.',
  },
  {
    name: 'fs_write',
    title: 'Write File',
    description: 'Write a file into the workspace with approval gating.',
    riskLevel: 'medium',
    autoDispatchEligible: false,
    category: 'workspace',
    rationale: 'Workspace writes mutate local state and stay under approval control.',
  },
  {
    name: 'bash',
    title: 'Shell Command',
    description: 'Run a bounded shell command inside the workspace.',
    riskLevel: 'medium',
    autoDispatchEligible: false,
    category: 'shell',
    rationale: 'Shell commands can mutate the workspace or environment and require safety checks.',
  },
  {
    name: 'deploy_artifact',
    title: 'Deploy Artifact',
    description: 'Publish an artifact to the deployment output path.',
    riskLevel: 'high',
    autoDispatchEligible: false,
    category: 'publish',
    rationale: 'Publish operations are outward-facing and must stay gated.',
  },
  {
    name: 'deploy_workspace',
    title: 'Deploy Workspace',
    description: 'Publish or sync the workspace to the deployment target.',
    riskLevel: 'high',
    autoDispatchEligible: false,
    category: 'publish',
    rationale: 'Workspace deployment is a high-impact publish action.',
  },
  {
    name: 'etf_lab',
    title: 'ETF Lab',
    description: 'Run local ETF analysis commands.',
    riskLevel: 'medium',
    autoDispatchEligible: false,
    category: 'simulation',
    rationale: 'External CLI execution is useful but not low-risk enough for automatic dispatch.',
  },
  {
    name: 'fds_sim',
    title: 'FDS Sim',
    description: 'Run local FDS / PyroSim simulation commands.',
    riskLevel: 'medium',
    autoDispatchEligible: false,
    category: 'simulation',
    rationale: 'Simulation execution is bounded but still operationally heavier than read-only tools.',
  },
]

export function getPaacToolSlice(): PaacToolSlice {
  const entries = TOOL_SLICE.map((entry) => {
    const tool = toolRegistry.get(entry.name)
    if (!tool) {
      throw new Error(`PAAC tool slice references unknown tool: ${entry.name}`)
    }
    return {
      ...entry,
      title: entry.title ?? tool.name,
      description: entry.description ?? tool.description,
    }
  })

  const lowRiskTools = entries.filter((entry) => entry.riskLevel === 'low')
  const guardedTools = entries.filter((entry) => entry.riskLevel !== 'low')

  return {
    summary: {
      total: entries.length,
      lowRisk: lowRiskTools.length,
      mediumRisk: entries.filter((entry) => entry.riskLevel === 'medium').length,
      highRisk: entries.filter((entry) => entry.riskLevel === 'high').length,
      autoDispatchEligible: entries.filter((entry) => entry.autoDispatchEligible).length,
    },
    lowRiskTools,
    guardedTools,
  }
}

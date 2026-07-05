import type { RiskLevel } from '@/shared/types'

export interface ToolPolicy {
  riskLevel: RiskLevel
  approvalRequired: boolean
  sideEffectClass: 'read' | 'workspace_write' | 'artifact_write' | 'shell' | 'deploy' | 'report' | 'unknown'
  reasons: string[]
}

const READ_ONLY_TOOLS = new Set(['fs_list', 'fs_read', 'read_artifact', 'read_attachment', 'ask_user', 'web_fetch'])
const REPORT_TOOLS = new Set(['plan_tasks', 'report_task_status', 'report_task_result'])
const ARTIFACT_WRITE_TOOLS = new Set(['write_artifact'])
const WORKSPACE_WRITE_TOOLS = new Set(['fs_write'])
const DEPLOY_TOOLS = new Set(['deploy_artifact', 'deploy_workspace'])
const SHELL_TOOLS = new Set(['bash'])

export function classifyToolPolicy(toolName: string): ToolPolicy {
  if (READ_ONLY_TOOLS.has(toolName)) {
    return {
      riskLevel: 'low',
      approvalRequired: false,
      sideEffectClass: 'read',
      reasons: [],
    }
  }
  if (REPORT_TOOLS.has(toolName)) {
    return {
      riskLevel: 'low',
      approvalRequired: false,
      sideEffectClass: 'report',
      reasons: [],
    }
  }
  if (ARTIFACT_WRITE_TOOLS.has(toolName)) {
    return {
      riskLevel: 'medium',
      approvalRequired: false,
      sideEffectClass: 'artifact_write',
      reasons: ['Creates or updates a previewable artifact'],
    }
  }
  if (WORKSPACE_WRITE_TOOLS.has(toolName)) {
    return {
      riskLevel: 'medium',
      approvalRequired: true,
      sideEffectClass: 'workspace_write',
      reasons: ['Writes to the workspace filesystem'],
    }
  }
  if (DEPLOY_TOOLS.has(toolName)) {
    return {
      riskLevel: 'high',
      approvalRequired: true,
      sideEffectClass: 'deploy',
      reasons: ['Creates or updates a deployment preview'],
    }
  }
  if (SHELL_TOOLS.has(toolName)) {
    return {
      riskLevel: 'high',
      approvalRequired: true,
      sideEffectClass: 'shell',
      reasons: ['Can execute host commands'],
    }
  }

  return {
    riskLevel: 'low',
    approvalRequired: false,
    sideEffectClass: 'unknown',
    reasons: ['Tool risk not classified'],
  }
}

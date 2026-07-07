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

/**
 * Regex patterns for dependency manifest / lockfile files.
 * Matching files are considered high-risk on write operations.
 */
export const DEPENDENCY_FILE_PATTERNS: RegExp[] = [
  /package\.json$/,
  /pnpm-lock\.yaml$/,
  /package-lock\.json$/,
  /yarn\.lock$/,
  /\.npmrc$/,
]

/**
 * Check whether a file path matches one of the known dependency-manifest patterns.
 * Returns a high-risk ToolPolicy if matched, or null otherwise.
 */
export function classifyDependencyFileRisk(fileName: string): ToolPolicy | null {
  for (const pattern of DEPENDENCY_FILE_PATTERNS) {
    if (pattern.test(fileName)) {
      return {
        riskLevel: 'high',
        approvalRequired: true,
        sideEffectClass: 'workspace_write',
        reasons: ['Modifies dependency manifest — audit required'],
      }
    }
  }
  return null
}

export function classifyToolPolicy(toolName: string, args?: Record<string, unknown>): ToolPolicy {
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
    // Check if the write target is a dependency manifest / lockfile — escalate to high risk
    if (args) {
      const filePath = args['path'] ?? args['filePath'] ?? args['file']
      if (typeof filePath === 'string') {
        const depRisk = classifyDependencyFileRisk(filePath)
        if (depRisk) return depRisk
      }
    }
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

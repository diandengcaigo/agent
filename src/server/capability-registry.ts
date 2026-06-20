export const CAPABILITY_IDS = [
  'code_analysis',
  'code_write',
  'code_review',
  'documentation',
  'testing',
  'ui_design',
  'database_design',
] as const

export const REQUESTED_TOOL_IDS = [
  'fs_list',
  'fs_read',
  'fs_write',
  'bash',
  'read_artifact',
  'write_artifact',
  'deploy_artifact',
  'deploy_workspace',
  'report_task_status',
  'report_task_result',
] as const

export const PERMISSION_IDS = [
  'workspace_read',
  'workspace_write',
  'shell_execute',
  'network_access',
  'dependency_install',
  'external_publish',
] as const

export const ACTION_IDS = [
  'delete_file',
  'move_file',
  'database_migration',
  'deploy',
  'external_publish',
  'security_policy_change',
] as const

export type CapabilityId = (typeof CAPABILITY_IDS)[number]
export type RequestedToolId = (typeof REQUESTED_TOOL_IDS)[number]
export type PermissionId = (typeof PERMISSION_IDS)[number]
export type ActionId = (typeof ACTION_IDS)[number]

const CAPABILITIES = new Set<string>(CAPABILITY_IDS)
const TOOLS = new Set<string>(REQUESTED_TOOL_IDS)
const PERMISSIONS = new Set<string>(PERMISSION_IDS)
const ACTIONS = new Set<string>(ACTION_IDS)

export interface RegistryNormalizationResult<T extends string> {
  known: T[]
  unknown: string[]
}

function normalizeIds<T extends string>(
  values: string[] | undefined,
  allowed: Set<string>,
): RegistryNormalizationResult<T> {
  const known: T[] = []
  const unknown: string[] = []
  for (const value of values ?? []) {
    const trimmed = value.trim()
    if (!trimmed) continue
    if (!allowed.has(trimmed)) {
      if (!unknown.includes(trimmed)) unknown.push(trimmed)
      continue
    }
    if (!known.includes(trimmed as T)) known.push(trimmed as T)
  }
  return { known, unknown }
}

export function normalizeCapabilityIds(
  values: string[] | undefined,
): RegistryNormalizationResult<CapabilityId> {
  return normalizeIds<CapabilityId>(values, CAPABILITIES)
}

export function normalizeRequestedToolIds(
  values: string[] | undefined,
): RegistryNormalizationResult<RequestedToolId> {
  return normalizeIds<RequestedToolId>(values, TOOLS)
}

export function normalizePermissionIds(
  values: string[] | undefined,
): RegistryNormalizationResult<PermissionId> {
  return normalizeIds<PermissionId>(values, PERMISSIONS)
}

export function normalizeActionIds(
  values: string[] | undefined,
): RegistryNormalizationResult<ActionId> {
  return normalizeIds<ActionId>(values, ACTIONS)
}

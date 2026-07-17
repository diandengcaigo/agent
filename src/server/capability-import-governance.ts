import { createHash } from 'node:crypto'

export type CapabilityFamily = 'skill' | 'pack'
export type CapabilitySourceType = 'registry' | 'builtin' | 'external'
export type CapabilityRole = 'viewer' | 'member' | 'admin' | 'owner'
export type CapabilityCompatibilityStatus = 'PASS' | 'FAIL' | 'WARN'

export interface CapabilityCompatibilityCheck {
  label: string
  result: CapabilityCompatibilityStatus
  message: string
}

export interface CapabilityCompatibilityMatrix {
  status: CapabilityCompatibilityStatus
  checks: CapabilityCompatibilityCheck[]
  warnings: string[]
}

export interface CapabilityPermissionSummary {
  requiredRole: Exclude<CapabilityRole, 'viewer'>
  currentRole: CapabilityRole
  canMutate: boolean
  message: string
}

export interface CapabilityImportGovernance {
  capabilityFamily: CapabilityFamily
  sourceType: CapabilitySourceType
  sourceId: string
  sourceVersion: string
  targetOrganizationId: string
  targetRole: CapabilityRole
  compatibility: CapabilityCompatibilityMatrix
  permissionSummary: CapabilityPermissionSummary
  provenanceRef: string
  rollbackRef: string
  sourceRefs: string[]
}

export interface BuildCapabilityImportGovernanceInput {
  capabilityFamily: CapabilityFamily
  sourceType: CapabilitySourceType
  sourceId: string
  sourceVersion: string
  targetOrganizationId: string
  targetRole: CapabilityRole
  sourceRefs?: string[]
  allowExternalSources?: boolean
}

export function buildCapabilityImportGovernance(
  input: BuildCapabilityImportGovernanceInput,
): CapabilityImportGovernance {
  const sourceId = input.sourceId.trim()
  const sourceVersion = input.sourceVersion.trim()
  const sourceRefs = normalizeSourceRefs(input.sourceRefs)
  const canMutate = input.targetRole !== 'viewer'
  const compatibilityChecks: CapabilityCompatibilityCheck[] = [
    {
      label: 'Target organization',
      result: input.targetOrganizationId.trim() ? 'PASS' : 'FAIL',
      message: input.targetOrganizationId.trim()
        ? `Target organization resolved as ${input.targetOrganizationId}.`
        : 'Target organization is missing.',
    },
    {
      label: 'Source declaration',
      result: sourceId && sourceVersion ? 'PASS' : 'FAIL',
      message:
        sourceId && sourceVersion
          ? `Source ${sourceId}@${sourceVersion.slice(0, 12)} declared.`
          : 'Source id or version is missing.',
    },
    {
      label: 'Permission review',
      result: canMutate ? 'PASS' : 'FAIL',
      message: canMutate
        ? `Role ${input.targetRole} may mutate ${input.capabilityFamily} capabilities.`
        : 'Viewer access cannot mutate capability state.',
    },
    {
      label: 'Source trust',
      result: input.sourceType === 'external' && !input.allowExternalSources ? 'FAIL' : 'PASS',
      message:
        input.sourceType === 'external' && !input.allowExternalSources
          ? 'External capability sources are blocked by default.'
          : `Source type ${input.sourceType} is allowed for the current review.`,
    },
    {
      label: 'Provenance coverage',
      result: sourceRefs.length > 0 ? 'PASS' : 'WARN',
      message:
        sourceRefs.length > 0
          ? `Provenance references captured for ${sourceRefs.length} source items.`
          : 'No provenance references were supplied.',
    },
    {
      label: 'Rollback coverage',
      result: 'PASS',
      message: `Rollback reference prepared for ${input.capabilityFamily} source ${sourceId}.`,
    },
  ]

  const warnings = compatibilityChecks.filter((check) => check.result === 'WARN').map((check) => check.message)
  const hasFailure = compatibilityChecks.some((check) => check.result === 'FAIL')
  const hasWarning = !hasFailure && warnings.length > 0
  const compatibility: CapabilityCompatibilityMatrix = {
    status: hasFailure ? 'FAIL' : hasWarning ? 'WARN' : 'PASS',
    checks: compatibilityChecks,
    warnings,
  }

  return {
    capabilityFamily: input.capabilityFamily,
    sourceType: input.sourceType,
    sourceId,
    sourceVersion,
    targetOrganizationId: input.targetOrganizationId,
    targetRole: input.targetRole,
    compatibility,
    permissionSummary: {
      requiredRole: 'member',
      currentRole: input.targetRole,
      canMutate,
      message: canMutate
        ? `Role ${input.targetRole} may review and mutate ${input.capabilityFamily} capabilities.`
        : 'Viewer access is review-only.',
    },
    provenanceRef: `${input.capabilityFamily}:${sourceId}#${sourceVersion}`,
    rollbackRef: `${input.capabilityFamily}:${sourceId}@${sourceVersion}:rollback`,
    sourceRefs,
  }
}

export function buildSkillBundleGovernance(input: {
  targetOrganizationId: string
  targetRole: CapabilityRole
  skills: Array<{ name: string }>
  sourceType?: CapabilitySourceType
  sourceRef?: string
  sourceVersion?: string
  allowExternalSources?: boolean
}): CapabilityImportGovernance {
  const bundleHash = hashStable(input.skills)
  const sourceType = input.sourceType ?? 'registry'
  const sourceId = input.sourceRef?.trim() || `skill-bundle:${bundleHash.slice(0, 12)}`
  const sourceVersion = input.sourceVersion?.trim() || bundleHash
  return buildCapabilityImportGovernance({
    capabilityFamily: 'skill',
    sourceType,
    sourceId,
    sourceVersion,
    targetOrganizationId: input.targetOrganizationId,
    targetRole: input.targetRole,
    sourceRefs: input.skills.map((skill) => `skill:${skill.name}`),
    allowExternalSources: input.allowExternalSources,
  })
}

export function buildPackGovernance(input: {
  targetOrganizationId: string
  targetRole: CapabilityRole
  packSlug: string
  packVersion: string
  sourceRefs: string[]
  allowExternalSources?: boolean
}): CapabilityImportGovernance {
  return buildCapabilityImportGovernance({
    capabilityFamily: 'pack',
    sourceType: 'builtin',
    sourceId: input.packSlug,
    sourceVersion: input.packVersion,
    targetOrganizationId: input.targetOrganizationId,
    targetRole: input.targetRole,
    sourceRefs: input.sourceRefs,
    allowExternalSources: input.allowExternalSources,
  })
}

function normalizeSourceRefs(sourceRefs: string[] | undefined): string[] {
  return (sourceRefs ?? []).map((item) => item.trim()).filter((item) => item.length > 0)
}

function hashStable(value: unknown): string {
  return createHash('sha256').update(stableStringify(value)).digest('hex')
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
  return `{${entries.join(',')}}`
}

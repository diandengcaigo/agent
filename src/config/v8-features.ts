/**
 * V8 Feature Flag 配置
 *
 * V8 POC 能力默认关闭，通过环境变量 `AGENTHUB_V8_FEATURES`
 * 显式开启，避免把实验能力误写成正式发布能力。
 */

export type V8FeatureFlag =
  | 'selfImprovement'
  | 'evaluation'
  | 'canary'
  | 'temporalPoc'
  | 'memory'
  | 'semanticSearch'
  | 'lineage'
  | 'mcp'
  | 'complianceEnabled'
  | 'complianceReplay'
  | 'complianceEvidencePackage'
  | 'compliancePolicyAuthoring'
  | 'workspaceEnabled'
  | 'workspaceApprovals'
  | 'workspaceArtifacts'
  | 'workspaceRecovery'
  | 'workspaceTimeline'
  | 'skillsEnabled'
  | 'industryPacksEnabled'
  | 'industryPacksInstallation'
  | 'industryPacksUpgrade'
  | 'industryPacksExternalImport'
  | 'commercializationEnabled'
  | 'commercializationWrites'
  | 'federationEnabled'
  | 'federationPartnerOnboarding'
  | 'federationBoundaryEnforcement'
  | 'federationCredentialIssuance'
  | 'federationEvidencePackage'

export type V8FeatureFlags = Record<V8FeatureFlag, boolean>

const V8_DEFAULTS: V8FeatureFlags = {
  selfImprovement: false,
  evaluation: false,
  canary: false,
  temporalPoc: false,
  memory: false,
  semanticSearch: false,
  lineage: false,
  mcp: false,
  complianceEnabled: false,
  complianceReplay: false,
  complianceEvidencePackage: false,
  compliancePolicyAuthoring: false,
  workspaceEnabled: false,
  workspaceApprovals: false,
  workspaceArtifacts: false,
  workspaceRecovery: false,
  workspaceTimeline: false,
  skillsEnabled: false,
  industryPacksEnabled: false,
  industryPacksInstallation: false,
  industryPacksUpgrade: false,
  industryPacksExternalImport: false,
  commercializationEnabled: false,
  commercializationWrites: false,
  federationEnabled: false,
  federationPartnerOnboarding: false,
  federationBoundaryEnforcement: false,
  federationCredentialIssuance: false,
  federationEvidencePackage: false,
}

export function buildV8FeatureFlags(overrides?: Partial<V8FeatureFlags>): V8FeatureFlags {
  const flags: V8FeatureFlags = { ...V8_DEFAULTS }

  const envStr = process.env.AGENTHUB_V8_FEATURES
  if (envStr) {
    for (const part of envStr.split(',')) {
      const [key, rawValue] = part.split('=')
      if (key && rawValue !== undefined && key in V8_DEFAULTS) {
        ;(flags as Record<string, boolean>)[key] = rawValue === 'true'
      }
    }
  }

  if (overrides) {
    Object.assign(flags, overrides)
  }

  return flags
}

let cachedFlags: V8FeatureFlags | null = null

export function getV8FeatureFlags(): V8FeatureFlags {
  if (!cachedFlags) {
    cachedFlags = buildV8FeatureFlags()
  }
  return cachedFlags
}

export function isV8Enabled(flag: V8FeatureFlag): boolean {
  return getV8FeatureFlags()[flag]
}

export function resetV8FeatureFlags(): void {
  cachedFlags = null
}

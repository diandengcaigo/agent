import { afterEach, describe, expect, it } from 'vitest'

import { buildV8FeatureFlags, isV8Enabled, resetV8FeatureFlags } from './v8-features'

describe('v8 feature flags', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
  })

  it('keeps the V8 POC flags disabled by default', () => {
    const flags = buildV8FeatureFlags()

    expect(flags.selfImprovement).toBe(false)
    expect(flags.evaluation).toBe(false)
    expect(flags.canary).toBe(false)
    expect(flags.temporalPoc).toBe(false)
    expect(flags.memory).toBe(false)
    expect(flags.semanticSearch).toBe(false)
    expect(flags.lineage).toBe(false)
    expect(flags.mcp).toBe(false)
    expect(flags.complianceEnabled).toBe(false)
    expect(flags.complianceReplay).toBe(false)
    expect(flags.complianceEvidencePackage).toBe(false)
    expect(flags.compliancePolicyAuthoring).toBe(false)
    expect(flags.workspaceEnabled).toBe(false)
    expect(flags.workspaceApprovals).toBe(false)
    expect(flags.workspaceArtifacts).toBe(false)
    expect(flags.workspaceRecovery).toBe(false)
    expect(flags.workspaceTimeline).toBe(false)
    expect(flags.skillsEnabled).toBe(false)
    expect(flags.industryPacksEnabled).toBe(false)
    expect(flags.industryPacksInstallation).toBe(false)
    expect(flags.industryPacksUpgrade).toBe(false)
    expect(flags.industryPacksExternalImport).toBe(false)
    expect(flags.commercializationEnabled).toBe(false)
    expect(flags.commercializationWrites).toBe(false)
    expect(flags.federationEnabled).toBe(false)
    expect(flags.federationPartnerOnboarding).toBe(false)
    expect(flags.federationBoundaryEnforcement).toBe(false)
    expect(flags.federationCredentialIssuance).toBe(false)
    expect(flags.federationEvidencePackage).toBe(false)
    expect(isV8Enabled('memory')).toBe(false)
  })

  it('supports explicit environment overrides', () => {
    process.env.AGENTHUB_V8_FEATURES =
      'memory=true,semanticSearch=true,lineage=false,complianceEnabled=true,complianceReplay=true,complianceEvidencePackage=true,compliancePolicyAuthoring=false,workspaceEnabled=true,workspaceApprovals=true,workspaceArtifacts=true,workspaceRecovery=true,workspaceTimeline=true,skillsEnabled=true,industryPacksEnabled=true,industryPacksInstallation=true,industryPacksUpgrade=false,industryPacksExternalImport=false,commercializationEnabled=true,commercializationWrites=true,federationEnabled=true,federationPartnerOnboarding=true,federationBoundaryEnforcement=true,federationCredentialIssuance=true,federationEvidencePackage=true'
    resetV8FeatureFlags()

    const flags = buildV8FeatureFlags()

    expect(flags.memory).toBe(true)
    expect(flags.semanticSearch).toBe(true)
    expect(flags.lineage).toBe(false)
    expect(flags.complianceEnabled).toBe(true)
    expect(flags.complianceReplay).toBe(true)
    expect(flags.complianceEvidencePackage).toBe(true)
    expect(flags.compliancePolicyAuthoring).toBe(false)
    expect(flags.workspaceEnabled).toBe(true)
    expect(flags.workspaceApprovals).toBe(true)
    expect(flags.workspaceArtifacts).toBe(true)
    expect(flags.workspaceRecovery).toBe(true)
    expect(flags.workspaceTimeline).toBe(true)
    expect(flags.skillsEnabled).toBe(true)
    expect(flags.industryPacksEnabled).toBe(true)
    expect(flags.industryPacksInstallation).toBe(true)
    expect(flags.industryPacksUpgrade).toBe(false)
    expect(flags.industryPacksExternalImport).toBe(false)
    expect(flags.commercializationEnabled).toBe(true)
    expect(flags.commercializationWrites).toBe(true)
    expect(flags.federationEnabled).toBe(true)
    expect(flags.federationPartnerOnboarding).toBe(true)
    expect(flags.federationBoundaryEnforcement).toBe(true)
    expect(flags.federationCredentialIssuance).toBe(true)
    expect(flags.federationEvidencePackage).toBe(true)
  })
})

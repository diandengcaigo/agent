// == Base check type reused across all gates ==
export type GateCheckBase = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

// == Helm Chart Gate ==
export type HelmChartGateCheck = GateCheckBase

export type HelmChartGateSummary = {
  chartScaffoldReady: boolean
  templateScaffoldReady: boolean
  helmCliReady: boolean
  renderPathReady: boolean
  deployPathReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: HelmChartGateCheck[]
  evidence: string[]
}

export type HelmChartDeploySummary = {
  chartScaffoldReady: boolean
  renderPathReady: boolean
  deployPathReady: boolean
  releaseFlowReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<GateCheckBase>
}

// == CloudNativePG / Valkey Gate ==
export type CloudNativePGValkeyGateCheck = GateCheckBase

export type CloudNativePGValkeyGateSummary = {
  sqliteFirst: boolean
  cloudNativePgControllerPresent: boolean
  valkeyDependencyPresent: boolean
  clusterHaPlanDefined: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: CloudNativePGValkeyGateCheck[]
  evidence: string[]
}

export type CloudNativePGValkeySummary = {
  sqliteFirst: boolean
  cloudNativePgControllerPresent: boolean
  valkeyDependencyPresent: boolean
  clusterHaPlanDefined: boolean
  clusterReadinessReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

// == Keycloak / Ory Polis Gate ==
export type KeycloakOryPolisGateCheck = GateCheckBase

export type KeycloakOryPolisGateSummary = {
  localAuthBoundaryPresent: boolean
  oauthPkcePresent: boolean
  mobileAuthPresent: boolean
  externalIamPresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: KeycloakOryPolisGateCheck[]
  evidence: string[]
}

export type KeycloakOryPolisSummary = {
  localAuthBoundaryPresent: boolean
  oauthPkcePresent: boolean
  mobileAuthPresent: boolean
  externalIamPresent: boolean
  migrationReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

// == OpenBao / ESO Gate ==
export type OpenBaoEsoGateCheck = GateCheckBase

export type OpenBaoEsoGateSummary = {
  localSecretBoundaryPresent: boolean
  apiKeyAndOauthSecretPresent: boolean
  webhookSecretPresent: boolean
  externalSecretPlatformPresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: OpenBaoEsoGateCheck[]
  evidence: string[]
}

export type OpenBaoEsoSummary = {
  localSecretBoundaryPresent: boolean
  apiKeyAndOauthSecretPresent: boolean
  webhookSecretPresent: boolean
  externalSecretPlatformPresent: boolean
  migrationReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

// == OpenFGA / OPA Gate ==
export type OpenFgaOpaGateCheck = GateCheckBase

export type OpenFgaOpaGateSummary = {
  localPermissionBoundaryPresent: boolean
  handoffRiskBoundaryPresent: boolean
  commandApprovalBoundaryPresent: boolean
  workspaceAllowlistPresent: boolean
  externalPolicyEnginePresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: OpenFgaOpaGateCheck[]
  evidence: string[]
}

export type OpenFgaOpaSummary = {
  localPermissionBoundaryPresent: boolean
  handoffRiskBoundaryPresent: boolean
  commandApprovalBoundaryPresent: boolean
  workspaceAllowlistPresent: boolean
  externalPolicyEnginePresent: boolean
  policyPlanReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

// == SPIRE Gate ==
export type SpireGateCheck = GateCheckBase

export type SpireGateSummary = {
  localIdentityBoundaryPresent: boolean
  tenantReleaseIdentityPresent: boolean
  workloadIdentityControllerPresent: boolean
  mtlsBindingPlanDefined: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: SpireGateCheck[]
  evidence: string[]
}

export type SpireSummary = {
  localIdentityBoundaryPresent: boolean
  tenantReleaseIdentityPresent: boolean
  workloadIdentityControllerPresent: boolean
  mtlsBindingPlanDefined: boolean
  workloadIdentityPlanReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

// == APISIX / Svix Gate ==
export type ApisixSvixGateCheck = GateCheckBase

export type ApisixSvixGateSummary = {
  webhookRoutePresent: boolean
  subscriptionCrudPresent: boolean
  signatureCheckPresent: boolean
  eventEvidencePresent: boolean
  gatewayWiringPresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ApisixSvixGateCheck[]
  evidence: string[]
}

export type ApisixSvixSummary = {
  webhookRoutePresent: boolean
  subscriptionCrudPresent: boolean
  signatureCheckPresent: boolean
  eventEvidencePresent: boolean
  gatewayWiringPresent: boolean
  gatewayPlanReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

// == Audit / Trace / Cost Gate ==
export type AuditTraceCostCheck = GateCheckBase

export type AuditTraceCostSummary = {
  totalSignals: number
  passedSignals: number
  failedSignals: number
  estimatedTraceCostMicros: number
  estimatedTraceCostDollars: number
  checks: AuditTraceCostCheck[]
  evidence: string[]
}

// == GitOps / Argo Rollouts Gate ==
export type GitOpsRolloutsGateCheck = GateCheckBase

export type GitOpsRolloutsGateSummary = {
  localReleaseBaselinePresent: boolean
  freezeBaselinePresent: boolean
  releaseNoteTemplatePresent: boolean
  gitOpsControllerPresent: boolean
  rolloutResourcePresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: GitOpsRolloutsGateCheck[]
  evidence: string[]
}

export type GitOpsRolloutsSummary = {
  localReleaseBaselinePresent: boolean
  freezeBaselinePresent: boolean
  releaseNoteTemplatePresent: boolean
  gitOpsControllerPresent: boolean
  rolloutResourcePresent: boolean
  gitOpsPlanReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

// == Other existing types kept from original ==

export type ObservabilitySloStatus = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export type SecuritySuiteCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export type TenantContextCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export type AgentEvalGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export type CapacityHarnessMetric = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export type ChaosSuiteCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface PaacAcceptanceRun {
  id: string
  projectId: string
  projectName: string
  passed: boolean
  summary: string
}

export interface PaacDossierRun {
  id: string
  projectId: string
  projectName: string
  passed: boolean
  summary: string
}

export interface PaacReleaseRun {
  id: string
  projectId: string
  projectName: string
  passed: boolean
  summary: string
}

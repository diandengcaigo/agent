'use client'

import { Activity, ArrowLeft, Bell, Boxes, ClipboardCheck, Download, FolderKanban, Loader2, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'

import { OpsFrame } from '@/components/ops-frame'
import { Button } from '@/components/ui/button'
import type { AgentLifecycleEventRow, AgentLifecycleSubjectRow, GlobalAdmissionRequestRow, ProjectRow } from '@/db/schema'

type ProjectResponse = { projects: ProjectRow[] } | { error: string }

type RuntimeProviderCatalogItem = {
  adapterName: 'claude-code' | 'codex' | 'custom' | 'mock'
  title: string
  profile: 'local' | 'team' | 'enterprise'
}
type RuntimeProviderCatalogResponse =
  | {
      providers: RuntimeProviderCatalogItem[]
    }
  | { error: string }

type LangGraphAdapterSummary = {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  contractReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

type LangGraphAdapterResponse = LangGraphAdapterSummary | { error: string }

type OpenAIAgentsSdkAdapterSummary = {
  existingProviderPathsReady: boolean
  runtimePortReady: boolean
  langGraphContractReady: boolean
  contractReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

type OpenAIAgentsSdkAdapterResponse = OpenAIAgentsSdkAdapterSummary | { error: string }

type A2ARuntimeGatewaySummary = {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayContractReady: boolean
  gatewayWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

type A2ARuntimeGatewayResponse = A2ARuntimeGatewaySummary | { error: string }

type CrewAIContractSpikeSummary = {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  crewAIContractReady: boolean
  crewAIWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

type CrewAIContractSpikeResponse = CrewAIContractSpikeSummary | { error: string }

type AgentScopeContractSpikeSummary = {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  agentScopeContractReady: boolean
  agentScopeWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

type AgentScopeContractSpikeResponse = AgentScopeContractSpikeSummary | { error: string }

type MetaGPTTeamTemplateSummary = {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  contractSpikeReady: boolean
  metaGPTTemplateReady: boolean
  metaGPTWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

type MetaGPTTeamTemplateResponse = MetaGPTTeamTemplateSummary | { error: string }

type DifyFlowiseProviderAdapterSummary = {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  providerContractReady: boolean
  operatorGuideReady: boolean
  evidenceReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

type DifyFlowiseProviderAdapterResponse = DifyFlowiseProviderAdapterSummary | { error: string }

type LlamaIndexRetrievalAdapterSummary = {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  providerBoundaryReady: boolean
  retrievalContractReady: boolean
  operatorGuideReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

type LlamaIndexRetrievalAdapterResponse = LlamaIndexRetrievalAdapterSummary | { error: string }

type AgentRuntimePortSummary = {
  runtimeCatalogReady: boolean
  managementSurfaceReady: boolean
  acceptanceHookReady: boolean
  dossierHookReady: boolean
  adapterExpansionReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

type AgentRuntimePortSummaryResponse = AgentRuntimePortSummary | { error: string }

type RuntimeBenchmarkFinalBomEntry = {
  id: string
  title: string
  status: 'pass' | 'warn' | 'fail'
  evidence: string[]
}

type RuntimeBenchmarkFinalBomSummary = {
  runtimeCatalogCount: number
  contractCoverageCount: number
  benchmarkWiringReady: boolean
  finalBomReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  benchmarkEntries: RuntimeBenchmarkFinalBomEntry[]
  finalBomEntries: RuntimeBenchmarkFinalBomEntry[]
  controls: string[]
  evidence: string[]
}

type RuntimeBenchmarkFinalBomResponse = RuntimeBenchmarkFinalBomSummary | { error: string }

type GlobalAdmissionSummary = {
  total: number
  queued: number
  admitted: number
  released: number
  denied: number
  activeProjects: number
  maxActivePerProject: number
  minActivePerProject: number
  fairnessSkew: number
  schedulerState: 'idle' | 'balanced' | 'skewed' | 'saturated'
}

type GlobalAdmissionGraphSnapshot = {
  projects: ProjectRow[]
  requests: GlobalAdmissionRequestRow[]
  summary: GlobalAdmissionSummary
}

type GlobalAdmissionGraphResponse = GlobalAdmissionGraphSnapshot | { error: string }

type LongHorizonOpsSummary = {
  stopState: 'READY_TO_STOP' | 'NEEDS_CLEANUP' | 'ACTIVE_WORK'
  readyToStop: boolean
  activeRuns: number
  activeWorkflows: number
  pendingHandoffs: number
  recoverableSideEffects: number
  preparedWorkflowMigrations: number
  documentedRunbooks: boolean
  supportPackReady: boolean
  cleanupRunbookReady: boolean
  blockers: string[]
  cleanupTargets: string[]
  evidence: string[]
}

type LongHorizonOpsResponse = LongHorizonOpsSummary | { error: string }

type UsageBucket = {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheCreationTokens: number
  totalTokens: number
  runs: number
}

type UsageSummary = {
  today: UsageBucket
  week: UsageBucket
  allTime: UsageBucket
  topConversations: Array<{
    id: string
    title: string
    totalTokens: number
    runs: number
    updatedAt: number
  }>
  byAgent: Array<{
    agentId: string
    name: string
    totalTokens: number
    runs: number
  }>
  byModel: Array<{
    model: string
    totalTokens: number
    runs: number
  }>
}

type UsageSummaryResponse = UsageSummary | { error: string }

type PaacComposeGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type PaacComposeGateSummary = {
  configReady: boolean
  daemonReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacComposeGateCheck[]
  evidence: string[]
}

type PaacComposeGateResponse = PaacComposeGateSummary | { error: string }

type PaacPostgresqlBootstrapCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type PaacPostgresqlBootstrapGateSummary = {
  sqliteFirst: boolean
  pgDriverPresent: boolean
  postgresDialectPresent: boolean
  bootstrapPathDefined: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacPostgresqlBootstrapCheck[]
  evidence: string[]
}

type PaacPostgresqlBootstrapGateResponse = PaacPostgresqlBootstrapGateSummary | { error: string }

type HelmChartGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type HelmChartGateSummary = {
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

type HelmChartGateResponse = HelmChartGateSummary | { error: string }

type HelmChartDeploySummary = {
  chartScaffoldReady: boolean
  renderPathReady: boolean
  deployPathReady: boolean
  releaseFlowReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

type HelmChartDeployResponse = HelmChartDeploySummary | { error: string }

type CloudNativePGValkeyGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type CloudNativePGValkeyGateSummary = {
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

type CloudNativePGValkeyGateResponse = CloudNativePGValkeyGateSummary | { error: string }

type CloudNativePGValkeySummary = {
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

type CloudNativePGValkeySummaryResponse = CloudNativePGValkeySummary | { error: string }

type KeycloakOryPolisSummary = {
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

type KeycloakOryPolisSummaryResponse = KeycloakOryPolisSummary | { error: string }

type KeycloakOryPolisGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type KeycloakOryPolisGateSummary = {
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

type KeycloakOryPolisGateResponse = KeycloakOryPolisGateSummary | { error: string }

type OpenBaoEsoGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type OpenBaoEsoGateSummary = {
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

type OpenBaoEsoGateResponse = OpenBaoEsoGateSummary | { error: string }

type OpenBaoEsoSummary = {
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

type OpenBaoEsoSummaryResponse = OpenBaoEsoSummary | { error: string }

type OpenFgaOpaGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type OpenFgaOpaGateSummary = {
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

type OpenFgaOpaGateResponse = OpenFgaOpaGateSummary | { error: string }

type OpenFgaOpaSummary = {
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

type OpenFgaOpaSummaryResponse = OpenFgaOpaSummary | { error: string }

type SpireGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type SpireGateSummary = {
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

type SpireGateResponse = SpireGateSummary | { error: string }

type SpireSummary = {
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

type SpireSummaryResponse = SpireSummary | { error: string }

type ApisixSvixSummary = {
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

type ApisixSvixSummaryResponse = ApisixSvixSummary | { error: string }

type ApisixSvixGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type ApisixSvixGateSummary = {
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

type ApisixSvixGateResponse = ApisixSvixGateSummary | { error: string }

type AuditTraceCostCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type AuditTraceCostSummary = {
  totalSignals: number
  passedSignals: number
  failedSignals: number
  estimatedTraceCostMicros: number
  estimatedTraceCostDollars: number
  checks: AuditTraceCostCheck[]
  evidence: string[]
}

type AuditTraceCostResponse = AuditTraceCostSummary | { error: string }

type GitOpsRolloutsGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type GitOpsRolloutsGateSummary = {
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

type GitOpsRolloutsGateResponse = GitOpsRolloutsGateSummary | { error: string }

type GitOpsRolloutsSummary = {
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

type GitOpsRolloutsSummaryResponse = GitOpsRolloutsSummary | { error: string }

type ObservabilitySloStatus = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type ObservabilitySummary = {
  platform: string
  uptimeSeconds: number
  dbHealthy: boolean
  otelConfigured: boolean
  otelEndpoint: string | null
  otelServiceName: string | null
  agentRuns: {
    total: number
    withUsage: number
    usageCoveragePercent: number
    latestStartedAt: number | null
  }
  taskEvents: {
    total: number
    latestCreatedAt: number | null
    latestAgeMinutes: number | null
  }
  projectEvents: {
    total: number
    latestCreatedAt: number | null
    latestAgeMinutes: number | null
  }
  slo: ObservabilitySloStatus[]
}

type ObservabilitySummaryResponse = ObservabilitySummary | { error: string }

type ObservabilityGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type ObservabilityGateSummary = {
  platform: string
  otelConfigured: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ObservabilityGateCheck[]
  evidence: string[]
}

type ObservabilityGateResponse = ObservabilityGateSummary | { error: string }

type SupplyChainDependencyEntry = {
  name: string
  version: string
  source: 'dependencies' | 'devDependencies'
}

type SupplyChainSummary = {
  packageName: string
  packageVersion: string
  license: string
  lockfilePresent: boolean
  directDependencyCount: number
  devDependencyCount: number
  totalDeclaredDependencyCount: number
  topDependencies: SupplyChainDependencyEntry[]
  controls: string[]
  sbomReady: boolean
  provenanceReady: boolean
  vulnerabilityScanReady: boolean
}

type SupplyChainSummaryResponse = SupplyChainSummary | { error: string }

type SupplyChainSbomFragment = {
  format: 'paac-sbom-fragment-v1'
  generatedAt: number
  packageName: string
  packageVersion: string
  lockfilePresent: boolean
  componentCount: number
  components: Array<{
    name: string
    version: string
    source: 'dependencies' | 'devDependencies'
    kind: 'runtime' | 'development'
  }>
  ready: boolean
  controls: string[]
  evidence: string[]
}

type SupplyChainSbomFragmentResponse = SupplyChainSbomFragment | { error: string }

type SupplyChainGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type SupplyChainGateSummary = {
  sbomReady: boolean
  provenanceReady: boolean
  auditReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: SupplyChainGateCheck[]
  evidence: string[]
}

type SupplyChainGateResponse = SupplyChainGateSummary | { error: string }

type SupplyChainProvenanceSlotSummary = {
  slotId: string
  slotDefined: boolean
  externalAttestationReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

type SupplyChainProvenanceSlotResponse = SupplyChainProvenanceSlotSummary | { error: string }

type ArtifactStoreTypeCount = {
  type: string
  count: number
}

type ArtifactStoreGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type ArtifactStoreGateSummary = {
  totalArtifacts: number
  versionedArtifacts: number
  versionChains: number
  typeCounts: ArtifactStoreTypeCount[]
  latestArtifact: {
    id: string
    title: string
    type: string
    version: number
    conversationTitle: string | null
  } | null
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ArtifactStoreGateCheck[]
  evidence: string[]
}

type ArtifactStoreGateResponse = ArtifactStoreGateSummary | { error: string }

type SecuritySuiteCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type SecuritySuiteSummary = {
  platform: 'posix' | 'windows'
  commandPolicy: {
    posixPatterns: number
    windowsPatterns: number
    blockedSamples: number
    blockedSamplePasses: number
    allowedSamples: number
    allowedSamplePasses: number
  }
  providerSmoke: {
    provider: 'openai' | 'openai-compatible' | 'anthropic' | null
    automatedReady: boolean
    missing: string[]
    command: string
    notes: string[]
    skipReason: string
  }
  checks: SecuritySuiteCheck[]
  evidence: string[]
}

type SecuritySuiteResponse = SecuritySuiteSummary | { error: string }

type PaacReleaseRunSuiteCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type PaacReleaseRunSuiteScenario = {
  id: string
  title: string
  description: string
  expectedShape: string
}

type PaacReleaseRunSuiteSummary = {
  releaseSignals: number
  runtimeSignals: number
  docsSignals: number
  controlSurfaceSignals: number
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacReleaseRunSuiteCheck[]
  scenarios: PaacReleaseRunSuiteScenario[]
  evidence: string[]
}

type PaacReleaseRunSuiteResponse = PaacReleaseRunSuiteSummary | { error: string }

type TenantContextCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type TenantContextScenario = {
  id: string
  title: string
  description: string
  expectedShape: string
}

type TenantContextSummary = {
  identitySignals: number
  runtimeSignals: number
  managementSignals: number
  documentationSignals: number
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: TenantContextCheck[]
  scenarios: TenantContextScenario[]
  evidence: string[]
}

type TenantContextResponse = TenantContextSummary | { error: string }

type TenantIsolationSuiteCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type TenantIsolationSuiteScenario = {
  id: string
  title: string
  description: string
  expectedShape: string
}

type TenantIsolationSuiteSummary = {
  projectScopedSignals: number
  workspaceGuardSignals: number
  agentBoundarySignals: number
  controlSurfaceSignals: number
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: TenantIsolationSuiteCheck[]
  scenarios: TenantIsolationSuiteScenario[]
  evidence: string[]
}

type TenantIsolationSuiteResponse = TenantIsolationSuiteSummary | { error: string }

type AgentEvalGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type AgentEvalGateSummary = {
  totalCases: number
  passedCases: number
  failedCases: number
  checks: AgentEvalGateCheck[]
  evidence: string[]
}

type AgentEvalGateResponse = AgentEvalGateSummary | { error: string }

type CapacityHarnessMetric = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
  value: number
  softLimit: number
  hardLimit: number
}

type CapacityHarnessScenario = {
  id: string
  title: string
  description: string
  expectedShape: string
}

type CapacityHarnessSummary = {
  totalRecords: number
  loadScore: number
  metrics: CapacityHarnessMetric[]
  scenarios: CapacityHarnessScenario[]
  evidence: string[]
}

type CapacityHarnessResponse = CapacityHarnessSummary | { error: string }

type ChaosSuiteCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type ChaosSuiteScenario = {
  id: string
  title: string
  description: string
  expectedShape: string
}

type ChaosSuiteSummary = {
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ChaosSuiteCheck[]
  scenarios: ChaosSuiteScenario[]
  evidence: string[]
}

type ChaosSuiteResponse = ChaosSuiteSummary | { error: string }

type StandardAcceptanceScenario = {
  id: string
  title: string
  description: string
  agentCount: number
  maxCostMicros: number
  recoveryRequirement: string
  hardGate: string
}

type StandardAcceptanceSuiteCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type StandardAcceptanceSuiteSummary = {
  scenarioCount: number
  multiAgentScenarioCount: number
  hardGateCount: number
  recoveryRequirementCount: number
  maxScenarioCostMicros: number
  totalCostBudgetMicros: number
  checks: StandardAcceptanceSuiteCheck[]
  scenarios: StandardAcceptanceScenario[]
  evidence: string[]
}

type StandardAcceptanceSuiteResponse = StandardAcceptanceSuiteSummary | { error: string }

type AgentLifecycleSubjectType = 'definition' | 'version' | 'instance' | 'team'
type AgentLifecycleStatus = 'draft' | 'active' | 'draining' | 'terminated' | 'retired'

type AgentLifecycleSummary = {
  subjects: AgentLifecycleSubjectRow[]
  events: AgentLifecycleEventRow[]
  totals: {
    subjects: number
    events: number
    byType: Record<AgentLifecycleSubjectType, number>
    byStatus: Record<AgentLifecycleStatus, number>
  }
}

type AgentLifecycleResponse = AgentLifecycleSummary | { error: string }

type TeamTemplateSummary = {
  id: string
  name: string
  description: string
  ownerId: string
  recommendedAgentIds: string[]
  workflowStages: string[]
  outcomeContract: string
  readinessRequirement: string
}

type TeamTemplatesResponse = { templates: TeamTemplateSummary[] } | { error: string }

type PaacToolSliceEntry = {
  name: string
  title: string
  description: string
  riskLevel: 'low' | 'medium' | 'high'
  autoDispatchEligible: boolean
  category: 'read' | 'report' | 'workspace' | 'simulation' | 'publish' | 'shell' | 'task'
  rationale: string
}

type PaacToolSlice = {
  summary: {
    total: number
    lowRisk: number
    mediumRisk: number
    highRisk: number
    autoDispatchEligible: number
  }
  lowRiskTools: PaacToolSliceEntry[]
  guardedTools: PaacToolSliceEntry[]
}

type PaacToolSliceResponse = PaacToolSlice | { error: string }

type LifecycleSubjectTypeOption = AgentLifecycleSubjectType

type PaacToolSliceGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

type PaacToolSliceGateSummary = {
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacToolSliceGateCheck[]
  evidence: string[]
}

type PaacToolSliceGateResponse = PaacToolSliceGateSummary | { error: string }

interface PaacAcceptanceCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

interface PaacAcceptanceRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: 'team' | 'enterprise' | 'regulated'
  passed: boolean
  summary: string
  generatedAt: number
  checks: PaacAcceptanceCheck[]
}

interface PaacDossierCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

interface PaacDossierRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: 'team' | 'enterprise' | 'regulated'
  passed: boolean
  summary: string
  generatedAt: number
  checks: PaacDossierCheck[]
}

interface PaacReleaseCheck {
  id: string
  title: string
  domain: string
  passed: boolean
  evidence: string[]
  blockers: string[]
}

interface PaacReleaseRun {
  id: string
  projectId: string
  projectName: string
  releaseId: string
  deploymentProfile: 'team' | 'enterprise' | 'regulated'
  passed: boolean
  summary: string
  generatedAt: number
  checks: PaacReleaseCheck[]
  acceptanceRun: PaacAcceptanceRun
  dossierRun: PaacDossierRun
}

const DOC_LINKS = [
  { label: 'PAAC progress home', path: 'docs/paac-progress-home.md', note: 'single entrypoint' },
  { label: 'Diff ledger', path: 'docs/paac-diff-ledger.md', note: 'PAAC-115..166' },
  { label: 'Control evidence', path: 'docs/paac-control-evidence.md', note: 'evidence index' },
  { label: 'Boundary lock', path: 'docs/paac-boundary-lock.md', note: 'scope and non-goals' },
  { label: 'Gap registry', path: 'docs/paac-gap-registry.md', note: 'execution status' },
  { label: 'Vertical slice', path: 'docs/paac-vertical-slice-01.md', note: 'end-to-end baseline' },
  { label: 'Support pack', path: 'docs/paac-support-pack.md', note: 'handover / support' },
  { label: 'Compliance baseline', path: 'docs/paac-compliance-baseline.md', note: 'security base' },
  { label: 'Security test suite', path: 'docs/paac-security-test-suite.md', note: 'security checks' },
  { label: 'OpenFGA / OPA boundary', path: 'docs/paac-openfga-opa.md', note: 'policy boundary' },
  { label: 'OpenFGA / OPA gate', path: 'docs/paac-openfga-opa-gate.md', note: 'execution gate' },
  { label: 'OpenFGA / OPA evidence', path: 'docs/paac-openfga-opa-evidence.md', note: 'evidence ledger' },
  { label: 'OpenFGA / OPA policy inputs', path: 'docs/paac-openfga-opa-policy-inputs.md', note: 'policy inputs / gate / evidence' },
  { label: 'APISIX / Svix boundary', path: 'docs/paac-apisix-svix.md', note: 'webhook boundary' },
  { label: 'APISIX / Svix operator', path: 'docs/paac-apisix-svix-operator.md', note: 'webhook operator guide' },
  { label: 'APISIX / Svix gate', path: 'docs/paac-apisix-svix-gate.md', note: 'webhook gate' },
  { label: 'APISIX / Svix evidence', path: 'docs/paac-apisix-svix-evidence.md', note: 'evidence ledger' },
  { label: 'E3 staging acceptance', path: 'docs/runbooks/paac-e3-staging-acceptance.md', note: 'external staging' },
  { label: 'E3 staging checklist', path: 'docs/runbooks/paac-e3-staging-checklist.md', note: 'fillable staging form' },
  { label: 'V6.0 release note', path: 'docs/paac-v6.0-baseline-release.md', note: 'release template' },
  { label: 'V6.0 release record', path: 'docs/paac-v6.0-baseline-release-record.md', note: 'formal release record' },
  { label: 'PAAC closeout summary', path: 'docs/validation/paac-gap-closeout-summary-2026-06-29.md', note: 'ledger closeout' },
  { label: 'GitOps boundary', path: 'docs/paac-gitops-rollouts.md', note: 'declarative release boundary' },
  { label: 'GitOps operator', path: 'docs/paac-gitops-rollouts-operator.md', note: 'rollout operator guide' },
  { label: 'GitOps gate', path: 'docs/paac-gitops-rollouts-gate.md', note: 'rollout gate' },
  { label: 'GitOps evidence', path: 'docs/paac-gitops-rollouts-evidence.md', note: 'rollout evidence' },
  { label: 'Tenant context', path: 'docs/paac-tenant-context.md', note: 'project / release / dossier propagation' },
  { label: 'Tenant isolation suite', path: 'docs/paac-tenant-isolation-suite.md', note: 'project / workspace / agent boundaries' },
  { label: 'Agent release run', path: 'docs/paac-agent-release-run.md', note: 'release / run baseline' },
  { label: 'Agent eval gate', path: 'docs/paac-agent-eval-gate.md', note: 'agent evaluation' },
  { label: 'Capacity harness', path: 'docs/paac-capacity-harness.md', note: 'load envelope' },
  { label: 'Chaos suite', path: 'docs/paac-chaos-suite.md', note: 'failure recovery' },
  { label: 'Standard acceptance suite', path: 'docs/paac-standard-acceptance-suite.md', note: 'fixed multi-agent scenarios' },
  { label: 'Local compose', path: 'docs/paac-compose-gate.md', note: 'docker compose / daemon' },
  { label: 'Helm chart boundary', path: 'docs/paac-helm-chart.md', note: 'helm boundary' },
  { label: 'Helm chart operator', path: 'docs/paac-helm-chart-operator.md', note: 'helm operator guide' },
  { label: 'Helm chart gate', path: 'docs/paac-helm-chart-gate.md', note: 'helm gate' },
  { label: 'PostgreSQL bootstrap', path: 'docs/paac-postgresql-bootstrap-gate.md', note: 'SQLite first / future PG' },
  { label: 'PostgreSQL bootstrap ADR', path: 'docs/paac-postgresql-bootstrap-adr.md', note: 'final decision record' },
  { label: 'PostgreSQL bootstrap operator', path: 'docs/paac-postgresql-bootstrap-operator.md', note: 'fillable operator guide' },
  { label: 'Audit / trace / cost', path: 'docs/paac-audit-trace-cost.md', note: 'usage / audit / cost gate' },
  { label: 'Audit / trace / cost operator', path: 'docs/paac-audit-trace-cost-operator.md', note: 'operator guide' },
  { label: 'Tool slice guide', path: 'docs/paac-tool-slice.md', note: 'low-risk / guarded tools' },
  { label: 'Observability baseline', path: 'docs/paac-otel-slo.md', note: 'OTel / SLO' },
  { label: 'Observability operator', path: 'docs/paac-observability-operator.md', note: 'operational checklist' },
  { label: 'Observability collector', path: 'docs/paac-otel-slo-collector.md', note: 'external collector boundary' },
  { label: 'Observability gate', path: 'docs/paac-otel-slo-gate.md', note: 'collector boundary' },
  { label: 'Supply chain', path: 'docs/paac-supply-chain.md', note: 'SBOM / provenance path' },
  { label: 'Supply chain operator', path: 'docs/paac-supply-chain-operator.md', note: 'supply-chain operator guide' },
  { label: 'Supply chain gate', path: 'docs/paac-supply-chain-gate.md', note: 'audit / provenance gate' },
  { label: 'Supply chain evidence', path: 'docs/paac-supply-chain-evidence.md', note: 'evidence ledger' },
  { label: 'Supply chain provenance slot', path: 'docs/paac-supply-chain-provenance-slot.md', note: 'provenance / gate / evidence' },
  { label: 'CloudNativePG / Valkey boundary', path: 'docs/paac-cloudnativepg-valkey.md', note: 'data layer boundary' },
  { label: 'CloudNativePG / Valkey operator', path: 'docs/paac-cloudnativepg-valkey-operator.md', note: 'data layer operator guide' },
  { label: 'CloudNativePG / Valkey gate', path: 'docs/paac-cloudnativepg-valkey-gate.md', note: 'data layer gate' },
  { label: 'CloudNativePG / Valkey evidence', path: 'docs/paac-cloudnativepg-valkey-evidence.md', note: 'data layer evidence' },
  { label: 'Keycloak / Ory Polis boundary', path: 'docs/paac-keycloak-ory-polis.md', note: 'identity boundary' },
  { label: 'Keycloak / Ory Polis operator', path: 'docs/paac-keycloak-ory-polis-operator.md', note: 'identity operator guide' },
  { label: 'Keycloak / Ory Polis gate', path: 'docs/paac-keycloak-ory-polis-gate.md', note: 'identity gate' },
  { label: 'Keycloak / Ory Polis evidence', path: 'docs/paac-keycloak-ory-polis-evidence.md', note: 'identity evidence' },
  { label: 'OpenBao / ESO boundary', path: 'docs/paac-openbao-eso.md', note: 'secret boundary' },
  { label: 'OpenBao / ESO operator', path: 'docs/paac-openbao-eso-operator.md', note: 'secret operator guide' },
  { label: 'OpenBao / ESO gate', path: 'docs/paac-openbao-eso-gate.md', note: 'secret gate' },
  { label: 'OpenBao / ESO evidence', path: 'docs/paac-openbao-eso-evidence.md', note: 'secret evidence' },
  { label: 'SPIRE operator', path: 'docs/paac-spire-operator.md', note: 'workload identity operator guide' },
  { label: 'SPIRE boundary', path: 'docs/paac-spire.md', note: 'workload identity boundary' },
  { label: 'SPIRE gate', path: 'docs/paac-spire-gate.md', note: 'workload identity gate' },
  { label: 'SPIRE evidence', path: 'docs/paac-spire-evidence.md', note: 'workload identity evidence' },
  { label: 'Artifact store', path: 'docs/paac-artifact-store.md', note: 'preview / version / export' },
  { label: 'Runtime PRs', path: 'docs/paac-runtime-extension-prs.md', note: 'PAAC-157..166' },
  { label: 'Agent Runtime Port', path: 'docs/paac-agent-runtime-port.md', note: 'boundary / gate / evidence' },
  { label: 'Agent Runtime Port operator', path: 'docs/paac-agent-runtime-port-operator.md', note: 'field manual' },
  { label: 'LangGraph adapter', path: 'docs/paac-langgraph-adapter.md', note: 'standardization / gate / evidence' },
  { label: 'LangGraph adapter operator', path: 'docs/paac-langgraph-adapter-operator.md', note: 'field manual' },
  { label: 'OpenAI Agents SDK adapter', path: 'docs/paac-openai-agents-sdk-adapter.md', note: 'standardization / gate / evidence' },
  { label: 'OpenAI Agents SDK operator', path: 'docs/paac-openai-agents-sdk-adapter-operator.md', note: 'field manual' },
  { label: 'A2A runtime gateway', path: 'docs/paac-a2a-runtime-gateway.md', note: 'gateway / gate / evidence' },
  { label: 'A2A runtime gateway operator', path: 'docs/paac-a2a-runtime-gateway-operator.md', note: 'field manual' },
  { label: 'CrewAI contract spike', path: 'docs/paac-crewai-contract-spike.md', note: 'contract / gate / evidence' },
  { label: 'CrewAI contract spike operator', path: 'docs/paac-crewai-contract-spike-operator.md', note: 'field manual' },
  { label: 'AgentScope contract spike', path: 'docs/paac-agentscope-contract-spike.md', note: 'contract / gate / evidence' },
  { label: 'AgentScope contract spike operator', path: 'docs/paac-agentscope-contract-spike-operator.md', note: 'field manual' },
  { label: 'MetaGPT team template', path: 'docs/paac-metagpt-team-template.md', note: 'template / gate / evidence' },
  { label: 'MetaGPT team template operator', path: 'docs/paac-metagpt-team-template-operator.md', note: 'field manual' },
  { label: 'Service catalog', path: 'docs/paac-service-catalog.md', note: 'cross-team contracts' },
  { label: 'Counterexample suite', path: 'docs/paac-counterexample-suite.md', note: 'negative cases / mutation checks' },
  { label: 'Mutation suite', path: 'docs/paac-mutation-suite.md', note: 'mutation / invariant checks' },
  { label: 'Component freeze ADR', path: 'docs/paac-component-freeze-adr.md', note: 'freeze / exit standard' },
  { label: 'Agent lifecycle registry', path: 'docs/paac-agent-lifecycle.md', note: 'definition / version / instance / team' },
  { label: 'Agent lifecycle replace API', path: 'src/app/api/paac/agent-lifecycle/replace/route.ts', note: 'replace / bundle' },
  { label: 'Shared resource arbitration', path: 'docs/paac-shared-resource-arbitration.md', note: 'lease / queue / budget' },
  { label: 'Shared resource arbitration API', path: 'src/app/api/paac/shared-resource-arbitration/route.ts', note: 'admit / renew / release' },
  { label: 'Component exit docs', path: 'docs/paac-component-exit-docs.md', note: 'owner / rollback / migration' },
  { label: 'Dify/Flowise provider adapter', path: 'docs/paac-dify-flowise-provider-adapter.md', note: 'provider / gate / evidence' },
  { label: 'Dify/Flowise provider operator', path: 'docs/paac-dify-flowise-provider-adapter-operator.md', note: 'field manual' },
  { label: 'LlamaIndex retrieval adapter', path: 'docs/paac-llamaindex-retrieval-adapter.md', note: 'retrieval / gate / evidence' },
  { label: 'LlamaIndex retrieval operator', path: 'docs/paac-llamaindex-retrieval-adapter-operator.md', note: 'field manual' },
  { label: 'Runtime benchmark / final BOM', path: 'docs/paac-runtime-benchmark-final-bom.md', note: 'benchmark / gate / evidence' },
  { label: 'Runtime benchmark / final BOM operator', path: 'docs/paac-runtime-benchmark-final-bom-operator.md', note: 'field manual' },
  { label: 'Freeze baseline', path: 'docs/paac-freeze-baseline.md', note: 'V6.1收口' },
]

export default function PaacManagementPage() {
  const [projects, setProjects] = useState<ProjectRow[]>([])
  const [providers, setProviders] = useState<RuntimeProviderCatalogItem[]>([])
  const [langGraphAdapterSummary, setLangGraphAdapterSummary] = useState<LangGraphAdapterSummary | null>(null)
  const [openAIAgentsSdkAdapterSummary, setOpenAIAgentsSdkAdapterSummary] =
    useState<OpenAIAgentsSdkAdapterSummary | null>(null)
  const [a2ARuntimeGatewaySummary, setA2ARuntimeGatewaySummary] = useState<A2ARuntimeGatewaySummary | null>(null)
  const [crewaiContractSpikeSummary, setCrewAIContractSpikeSummary] =
    useState<CrewAIContractSpikeSummary | null>(null)
  const [agentScopeContractSpikeSummary, setAgentScopeContractSpikeSummary] =
    useState<AgentScopeContractSpikeSummary | null>(null)
  const [metaGPTTeamTemplateSummary, setMetaGPTTeamTemplateSummary] = useState<MetaGPTTeamTemplateSummary | null>(null)
  const [difyFlowiseProviderAdapterSummary, setDifyFlowiseProviderAdapterSummary] =
    useState<DifyFlowiseProviderAdapterSummary | null>(null)
  const [llamaIndexRetrievalAdapterSummary, setLlamaIndexRetrievalAdapterSummary] =
    useState<LlamaIndexRetrievalAdapterSummary | null>(null)
  const [agentRuntimePortSummary, setAgentRuntimePortSummary] = useState<AgentRuntimePortSummary | null>(null)
  const [runtimeBenchmarkFinalBomSummary, setRuntimeBenchmarkFinalBomSummary] =
    useState<RuntimeBenchmarkFinalBomSummary | null>(null)
  const [globalAdmissionSummary, setGlobalAdmissionSummary] = useState<GlobalAdmissionGraphSnapshot | null>(null)
  const [longHorizonOpsSummary, setLongHorizonOpsSummary] = useState<LongHorizonOpsSummary | null>(null)
  const [usageSummary, setUsageSummary] = useState<UsageSummary | null>(null)
  const [composeGateSummary, setComposeGateSummary] = useState<PaacComposeGateSummary | null>(null)
  const [postgresqlBootstrapGateSummary, setPostgresqlBootstrapGateSummary] =
    useState<PaacPostgresqlBootstrapGateSummary | null>(null)
  const [helmChartGateSummary, setHelmChartGateSummary] = useState<HelmChartGateSummary | null>(null)
  const [helmChartDeploySummary, setHelmChartDeploySummary] = useState<HelmChartDeploySummary | null>(null)
  const [cloudNativePGValkeySummary, setCloudNativePGValkeySummary] =
    useState<CloudNativePGValkeySummary | null>(null)
  const [keycloakOryPolisSummary, setKeycloakOryPolisSummary] =
    useState<KeycloakOryPolisSummary | null>(null)
  const [cloudNativePGValkeyGateSummary, setCloudNativePGValkeyGateSummary] =
    useState<CloudNativePGValkeyGateSummary | null>(null)
  const [keycloakOryPolisGateSummary, setKeycloakOryPolisGateSummary] =
    useState<KeycloakOryPolisGateSummary | null>(null)
  const [openBaoEsoGateSummary, setOpenBaoEsoGateSummary] = useState<OpenBaoEsoGateSummary | null>(null)
  const [openBaoEsoSummary, setOpenBaoEsoSummary] = useState<OpenBaoEsoSummary | null>(null)
  const [openFgaOpaGateSummary, setOpenFgaOpaGateSummary] = useState<OpenFgaOpaGateSummary | null>(null)
  const [openFgaOpaSummary, setOpenFgaOpaSummary] = useState<OpenFgaOpaSummary | null>(null)
  const [spireGateSummary, setSpireGateSummary] = useState<SpireGateSummary | null>(null)
  const [spireSummary, setSpireSummary] = useState<SpireSummary | null>(null)
  const [apisixSvixSummary, setApisixSvixSummary] = useState<ApisixSvixSummary | null>(null)
  const [apisixSvixGateSummary, setApisixSvixGateSummary] = useState<ApisixSvixGateSummary | null>(null)
  const [auditTraceCostSummary, setAuditTraceCostSummary] = useState<AuditTraceCostSummary | null>(null)
  const [gitOpsRolloutsSummary, setGitOpsRolloutsSummary] = useState<GitOpsRolloutsSummary | null>(null)
  const [gitOpsRolloutsGateSummary, setGitOpsRolloutsGateSummary] = useState<GitOpsRolloutsGateSummary | null>(null)
  const [toolSlice, setToolSlice] = useState<PaacToolSlice | null>(null)
  const [toolSliceGateSummary, setToolSliceGateSummary] = useState<PaacToolSliceGateSummary | null>(null)
  const [observabilitySummary, setObservabilitySummary] = useState<ObservabilitySummary | null>(null)
  const [observabilityGateSummary, setObservabilityGateSummary] = useState<ObservabilityGateSummary | null>(null)
  const [supplyChainSummary, setSupplyChainSummary] = useState<SupplyChainSummary | null>(null)
  const [supplyChainSbom, setSupplyChainSbom] = useState<SupplyChainSbomFragment | null>(null)
  const [supplyChainGateSummary, setSupplyChainGateSummary] = useState<SupplyChainGateSummary | null>(null)
  const [supplyChainProvenanceSlotSummary, setSupplyChainProvenanceSlotSummary] = useState<SupplyChainProvenanceSlotSummary | null>(null)
  const [artifactStoreGateSummary, setArtifactStoreGateSummary] = useState<ArtifactStoreGateSummary | null>(null)
  const [securitySuiteSummary, setSecuritySuiteSummary] = useState<SecuritySuiteSummary | null>(null)
  const [releaseRunSuiteSummary, setReleaseRunSuiteSummary] = useState<PaacReleaseRunSuiteSummary | null>(null)
  const [tenantContextSummary, setTenantContextSummary] = useState<TenantContextSummary | null>(null)
  const [tenantIsolationSuiteSummary, setTenantIsolationSuiteSummary] = useState<TenantIsolationSuiteSummary | null>(null)
  const [agentEvalGateSummary, setAgentEvalGateSummary] = useState<AgentEvalGateSummary | null>(null)
  const [capacityHarnessSummary, setCapacityHarnessSummary] = useState<CapacityHarnessSummary | null>(null)
  const [chaosSuiteSummary, setChaosSuiteSummary] = useState<ChaosSuiteSummary | null>(null)
  const [standardAcceptanceSuiteSummary, setStandardAcceptanceSuiteSummary] =
    useState<StandardAcceptanceSuiteSummary | null>(null)
  const [agentLifecycleSummary, setAgentLifecycleSummary] = useState<AgentLifecycleSummary | null>(null)
  const [teamTemplates, setTeamTemplates] = useState<TeamTemplateSummary[]>([])
  const [activeProjectId, setActiveProjectId] = useState<string>('')
  const [acceptanceRun, setAcceptanceRun] = useState<PaacAcceptanceRun | null>(null)
  const [dossierRun, setDossierRun] = useState<PaacDossierRun | null>(null)
  const [releaseRun, setReleaseRun] = useState<PaacReleaseRun | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [lifecycleSubjectType, setLifecycleSubjectType] = useState<LifecycleSubjectTypeOption>('definition')
  const [lifecycleSubjectName, setLifecycleSubjectName] = useState('')
  const [lifecycleSubjectDescription, setLifecycleSubjectDescription] = useState('')
  const [lifecycleOwnerId, setLifecycleOwnerId] = useState('')
  const [lifecycleParentId, setLifecycleParentId] = useState('')
  const [lifecycleStatus, setLifecycleStatus] = useState<AgentLifecycleStatus>('draft')
  const [lifecycleStateTransferBundle, setLifecycleStateTransferBundle] = useState('{}')
  const [lifecycleSubjectId, setLifecycleSubjectId] = useState('')
  const [lifecycleActorId, setLifecycleActorId] = useState('')
  const [lifecycleNextStatus, setLifecycleNextStatus] = useState<AgentLifecycleStatus>('active')
  const [lifecycleTransitionReason, setLifecycleTransitionReason] = useState('')
  const [lifecycleTransitionBundle, setLifecycleTransitionBundle] = useState('{}')
  const [lifecycleReplacementName, setLifecycleReplacementName] = useState('')
  const [lifecycleReplacementOwnerId, setLifecycleReplacementOwnerId] = useState('')
  const [lifecycleReplacementReason, setLifecycleReplacementReason] = useState('')
  const [lifecycleReplacementActivate, setLifecycleReplacementActivate] = useState(true)
  const [lifecycleReplacementBundle, setLifecycleReplacementBundle] = useState('{}')
  const [teamTemplateId, setTeamTemplateId] = useState('')
  const [teamTemplateName, setTeamTemplateName] = useState('')
  const [teamTemplateOwnerId, setTeamTemplateOwnerId] = useState('')
  const [teamTemplateDescription, setTeamTemplateDescription] = useState('')
  const [teamTemplateParentId, setTeamTemplateParentId] = useState('')

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? null,
    [activeProjectId, projects],
  )
  const recentLifecycleSubjects = useMemo(() => agentLifecycleSummary?.subjects.slice(0, 6) ?? [], [agentLifecycleSummary])
  const recentLifecycleEvents = useMemo(() => agentLifecycleSummary?.events.slice(0, 6) ?? [], [agentLifecycleSummary])

  const loadSnapshot = useCallback(async () => {
    const [projectsResponse, providersResponse, langGraphAdapterResponse, openAIAgentsSdkAdapterResponse, a2ARuntimeGatewayResponse, crewAIContractSpikeResponse, agentScopeContractSpikeResponse, metaGPTTeamTemplateResponse, difyFlowiseProviderAdapterResponse, llamaIndexRetrievalAdapterResponse, agentRuntimePortSummaryResponse, runtimeBenchmarkFinalBomResponse, globalAdmissionResponse, longHorizonOpsResponse, usageResponse, composeGateResponse, postgresqlBootstrapGateResponse, helmChartGateResponse, helmChartDeployResponse, cloudNativePGValkeySummaryResponse, cloudNativePGValkeyGateResponse, keycloakOryPolisSummaryResponse, keycloakOryPolisGateResponse, openBaoEsoSummaryResponse, openBaoEsoGateResponse, openFgaOpaSummaryResponse, openFgaOpaGateResponse, spireSummaryResponse, spireGateResponse, apisixSvixSummaryResponse, apisixSvixGateResponse, auditTraceCostResponse, gitOpsRolloutsSummaryResponse, gitOpsRolloutsGateResponse, toolSliceResponse, toolSliceGateResponse, observabilityResponse, observabilityGateResponse, supplyChainResponse, supplyChainSbomResponse, supplyChainGateResponse, supplyChainProvenanceSlotResponse, artifactStoreGateResponse, securitySuiteResponse, releaseRunSuiteResponse, tenantContextResponse, tenantIsolationSuiteResponse, agentEvalGateResponse, capacityHarnessResponse, chaosSuiteResponse, standardAcceptanceSuiteResponse, agentLifecycleResponse, teamTemplatesResponse] = await Promise.all([
      fetchJson<ProjectResponse>('/api/projects'),
      fetchJson<RuntimeProviderCatalogResponse>('/api/runtime/providers'),
      fetchJson<LangGraphAdapterResponse>('/api/paac/langgraph-adapter'),
      fetchJson<OpenAIAgentsSdkAdapterResponse>('/api/paac/openai-agents-sdk-adapter'),
      fetchJson<A2ARuntimeGatewayResponse>('/api/paac/a2a-runtime-gateway'),
      fetchJson<CrewAIContractSpikeResponse>('/api/paac/crewai-contract-spike'),
      fetchJson<AgentScopeContractSpikeResponse>('/api/paac/agentscope-contract-spike'),
      fetchJson<MetaGPTTeamTemplateResponse>('/api/paac/metagpt-team-template'),
      fetchJson<DifyFlowiseProviderAdapterResponse>('/api/paac/dify-flowise-provider-adapter'),
      fetchJson<LlamaIndexRetrievalAdapterResponse>('/api/paac/llamaindex-retrieval-adapter'),
      fetchJson<AgentRuntimePortSummaryResponse>('/api/paac/agent-runtime-port-summary'),
      fetchJson<RuntimeBenchmarkFinalBomResponse>('/api/paac/runtime-benchmark-final-bom'),
      fetchJson<GlobalAdmissionGraphResponse>('/api/paac/global-admission?resourceClass=global'),
      fetchJson<LongHorizonOpsResponse>('/api/paac/long-horizon-ops'),
      fetchJson<UsageSummaryResponse>('/api/usage/summary'),
      fetchJson<PaacComposeGateResponse>('/api/paac/compose-gate'),
      fetchJson<PaacPostgresqlBootstrapGateResponse>('/api/paac/postgresql-bootstrap-gate'),
      fetchJson<HelmChartGateResponse>('/api/paac/helm-chart-gate'),
      fetchJson<HelmChartDeployResponse>('/api/paac/helm-chart-deploy'),
      fetchJson<CloudNativePGValkeySummaryResponse>('/api/paac/cloudnativepg-valkey-summary'),
      fetchJson<CloudNativePGValkeyGateResponse>('/api/paac/cloudnativepg-valkey-gate'),
      fetchJson<KeycloakOryPolisSummaryResponse>('/api/paac/keycloak-ory-polis-summary'),
      fetchJson<KeycloakOryPolisGateResponse>('/api/paac/keycloak-ory-polis-gate'),
      fetchJson<OpenBaoEsoSummaryResponse>('/api/paac/openbao-eso-summary'),
      fetchJson<OpenBaoEsoGateResponse>('/api/paac/openbao-eso-gate'),
      fetchJson<OpenFgaOpaSummaryResponse>('/api/paac/openfga-opa-summary'),
      fetchJson<OpenFgaOpaGateResponse>('/api/paac/openfga-opa-gate'),
      fetchJson<SpireSummaryResponse>('/api/paac/spire-summary'),
      fetchJson<SpireGateResponse>('/api/paac/spire-gate'),
      fetchJson<ApisixSvixSummaryResponse>('/api/paac/apisix-svix-summary'),
      fetchJson<ApisixSvixGateResponse>('/api/paac/apisix-svix-gate'),
      fetchJson<AuditTraceCostResponse>('/api/paac/audit-trace-cost-gate'),
      fetchJson<GitOpsRolloutsSummaryResponse>('/api/paac/gitops-rollouts-summary'),
      fetchJson<GitOpsRolloutsGateResponse>('/api/paac/gitops-rollouts-gate'),
      fetchJson<PaacToolSliceResponse>('/api/paac/tool-slice'),
      fetchJson<PaacToolSliceGateResponse>('/api/paac/tool-slice-gate'),
      fetchJson<ObservabilitySummaryResponse>('/api/observability/summary'),
      fetchJson<ObservabilityGateResponse>('/api/observability/gate'),
      fetchJson<SupplyChainSummaryResponse>('/api/supply-chain/summary'),
      fetchJson<SupplyChainSbomFragmentResponse>('/api/supply-chain/sbom'),
      fetchJson<SupplyChainGateResponse>('/api/supply-chain/gate'),
      fetchJson<SupplyChainProvenanceSlotResponse>('/api/supply-chain/provenance-slot'),
      fetchJson<ArtifactStoreGateResponse>('/api/paac/artifact-store-gate'),
      fetchJson<SecuritySuiteResponse>('/api/paac/security-suite'),
      fetchJson<PaacReleaseRunSuiteResponse>('/api/paac/release-run-suite'),
      fetchJson<TenantContextResponse>('/api/paac/tenant-context'),
      fetchJson<TenantIsolationSuiteResponse>('/api/paac/tenant-isolation-suite'),
      fetchJson<AgentEvalGateResponse>('/api/paac/agent-eval-gate'),
      fetchJson<CapacityHarnessResponse>('/api/paac/capacity-harness'),
      fetchJson<ChaosSuiteResponse>('/api/paac/chaos-suite'),
      fetchJson<StandardAcceptanceSuiteResponse>('/api/paac/standard-acceptance-suite'),
      fetchJson<AgentLifecycleResponse>('/api/paac/agent-lifecycle'),
      fetchJson<TeamTemplatesResponse>('/api/paac/team-templates'),
    ])
    setProjects('projects' in projectsResponse ? projectsResponse.projects : [])
    setProviders('providers' in providersResponse ? providersResponse.providers : [])
    setLangGraphAdapterSummary('contractReady' in langGraphAdapterResponse ? langGraphAdapterResponse : null)
    setOpenAIAgentsSdkAdapterSummary(
      'contractReady' in openAIAgentsSdkAdapterResponse ? openAIAgentsSdkAdapterResponse : null,
    )
    setA2ARuntimeGatewaySummary('gatewayContractReady' in a2ARuntimeGatewayResponse ? a2ARuntimeGatewayResponse : null)
    setCrewAIContractSpikeSummary('crewAIContractReady' in crewAIContractSpikeResponse ? crewAIContractSpikeResponse : null)
    setAgentScopeContractSpikeSummary(
      'agentScopeContractReady' in agentScopeContractSpikeResponse ? agentScopeContractSpikeResponse : null,
    )
    setMetaGPTTeamTemplateSummary('metaGPTTemplateReady' in metaGPTTeamTemplateResponse ? metaGPTTeamTemplateResponse : null)
    setDifyFlowiseProviderAdapterSummary(
      'providerContractReady' in difyFlowiseProviderAdapterResponse ? difyFlowiseProviderAdapterResponse : null,
    )
    setLlamaIndexRetrievalAdapterSummary(
      'providerBoundaryReady' in llamaIndexRetrievalAdapterResponse ? llamaIndexRetrievalAdapterResponse : null,
    )
    setAgentRuntimePortSummary('adapterExpansionReady' in agentRuntimePortSummaryResponse ? agentRuntimePortSummaryResponse : null)
    setRuntimeBenchmarkFinalBomSummary(
      'runtimeCatalogCount' in runtimeBenchmarkFinalBomResponse ? runtimeBenchmarkFinalBomResponse : null,
    )
    setGlobalAdmissionSummary('summary' in globalAdmissionResponse ? globalAdmissionResponse : null)
    setLongHorizonOpsSummary('stopState' in longHorizonOpsResponse ? longHorizonOpsResponse : null)
    setUsageSummary('today' in usageResponse ? usageResponse : null)
    setComposeGateSummary('totalSignals' in composeGateResponse ? composeGateResponse : null)
    setPostgresqlBootstrapGateSummary(
      'totalSignals' in postgresqlBootstrapGateResponse ? postgresqlBootstrapGateResponse : null,
    )
    setHelmChartGateSummary('totalSignals' in helmChartGateResponse ? helmChartGateResponse : null)
    setHelmChartDeploySummary('releaseFlowReady' in helmChartDeployResponse ? helmChartDeployResponse : null)
    setCloudNativePGValkeySummary('clusterReadinessReady' in cloudNativePGValkeySummaryResponse ? cloudNativePGValkeySummaryResponse : null)
    setKeycloakOryPolisSummary('migrationReady' in keycloakOryPolisSummaryResponse ? keycloakOryPolisSummaryResponse : null)
    setOpenBaoEsoSummary('migrationReady' in openBaoEsoSummaryResponse ? openBaoEsoSummaryResponse : null)
    setOpenFgaOpaSummary('policyPlanReady' in openFgaOpaSummaryResponse ? openFgaOpaSummaryResponse : null)
    setSpireSummary('workloadIdentityPlanReady' in spireSummaryResponse ? spireSummaryResponse : null)
    setApisixSvixSummary('gatewayPlanReady' in apisixSvixSummaryResponse ? apisixSvixSummaryResponse : null)
    setCloudNativePGValkeyGateSummary(
      'totalSignals' in cloudNativePGValkeyGateResponse ? cloudNativePGValkeyGateResponse : null,
    )
    setKeycloakOryPolisGateSummary(
      'totalSignals' in keycloakOryPolisGateResponse ? keycloakOryPolisGateResponse : null,
    )
    setOpenBaoEsoGateSummary('totalSignals' in openBaoEsoGateResponse ? openBaoEsoGateResponse : null)
    setOpenFgaOpaGateSummary('totalSignals' in openFgaOpaGateResponse ? openFgaOpaGateResponse : null)
    setSpireGateSummary('totalSignals' in spireGateResponse ? spireGateResponse : null)
    setApisixSvixGateSummary('totalSignals' in apisixSvixGateResponse ? apisixSvixGateResponse : null)
    setAuditTraceCostSummary('totalSignals' in auditTraceCostResponse ? auditTraceCostResponse : null)
    setGitOpsRolloutsSummary('gitOpsPlanReady' in gitOpsRolloutsSummaryResponse ? gitOpsRolloutsSummaryResponse : null)
    setGitOpsRolloutsGateSummary('totalSignals' in gitOpsRolloutsGateResponse ? gitOpsRolloutsGateResponse : null)
    setToolSlice('summary' in toolSliceResponse ? toolSliceResponse : null)
    setToolSliceGateSummary('totalSignals' in toolSliceGateResponse ? toolSliceGateResponse : null)
    setObservabilitySummary('platform' in observabilityResponse ? observabilityResponse : null)
    setObservabilityGateSummary('totalSignals' in observabilityGateResponse ? observabilityGateResponse : null)
    setSupplyChainSummary('packageName' in supplyChainResponse ? supplyChainResponse : null)
    setSupplyChainSbom('format' in supplyChainSbomResponse ? supplyChainSbomResponse : null)
    setSupplyChainGateSummary('totalSignals' in supplyChainGateResponse ? supplyChainGateResponse : null)
    setSupplyChainProvenanceSlotSummary('slotId' in supplyChainProvenanceSlotResponse ? supplyChainProvenanceSlotResponse : null)
    setArtifactStoreGateSummary('totalSignals' in artifactStoreGateResponse ? artifactStoreGateResponse : null)
    setSecuritySuiteSummary('platform' in securitySuiteResponse ? securitySuiteResponse : null)
    setReleaseRunSuiteSummary('totalSignals' in releaseRunSuiteResponse ? releaseRunSuiteResponse : null)
    setTenantContextSummary('totalSignals' in tenantContextResponse ? tenantContextResponse : null)
    setTenantIsolationSuiteSummary('totalSignals' in tenantIsolationSuiteResponse ? tenantIsolationSuiteResponse : null)
    setAgentEvalGateSummary('totalCases' in agentEvalGateResponse ? agentEvalGateResponse : null)
    setCapacityHarnessSummary('totalRecords' in capacityHarnessResponse ? capacityHarnessResponse : null)
    setChaosSuiteSummary('totalSignals' in chaosSuiteResponse ? chaosSuiteResponse : null)
    setStandardAcceptanceSuiteSummary(
      'scenarioCount' in standardAcceptanceSuiteResponse ? standardAcceptanceSuiteResponse : null,
    )
    setAgentLifecycleSummary('subjects' in agentLifecycleResponse ? agentLifecycleResponse : null)
    setTeamTemplates('templates' in teamTemplatesResponse ? teamTemplatesResponse.templates : [])
    const loadedTeamTemplates = 'templates' in teamTemplatesResponse ? teamTemplatesResponse.templates : []
    if (loadedTeamTemplates.length > 0) {
      setTeamTemplateId((current) => current || loadedTeamTemplates[0].id)
      setTeamTemplateName((current) => current || loadedTeamTemplates[0].name)
      setTeamTemplateOwnerId((current) => current || loadedTeamTemplates[0].ownerId)
      setTeamTemplateDescription((current) => current || loadedTeamTemplates[0].description)
    }
    const first = 'projects' in projectsResponse ? projectsResponse.projects[0] : undefined
    if (first) {
      setActiveProjectId((current) => current || first.id)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void loadSnapshot()
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [loadSnapshot])

  async function runAcceptance() {
    if (!activeProjectId) {
      setNotice('先选择一个 PAAC 项目')
      return
    }
    await withBusy(`acceptance-${activeProjectId}`, async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(activeProjectId)}/enterprise-acceptance?profile=enterprise`)
      const payload = (await response.json().catch(() => ({}))) as { run?: PaacAcceptanceRun; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!payload.run) throw new Error('Enterprise acceptance response missing run data')
      setAcceptanceRun(payload.run)
      setNotice(payload.run.summary)
    })
  }

  async function runDossier() {
    if (!activeProjectId) {
      setNotice('先选择一个 PAAC 项目')
      return
    }
    await withBusy(`dossier-${activeProjectId}`, async () => {
      const response = await fetch(`/api/projects/${encodeURIComponent(activeProjectId)}/delivery-dossier?profile=enterprise&releaseId=v6.1`)
      const payload = (await response.json().catch(() => ({}))) as { run?: PaacDossierRun; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!payload.run) throw new Error('Delivery dossier response missing run data')
      setDossierRun(payload.run)
      setNotice(payload.run.summary)
    })
  }

  async function runRelease() {
    if (!activeProjectId) {
      setNotice('先选择一个 PAAC 项目')
      return
    }
    await withBusy(`release-${activeProjectId}`, async () => {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(activeProjectId)}/release-run?profile=enterprise&releaseId=v6.1`,
      )
      const payload = (await response.json().catch(() => ({}))) as { run?: PaacReleaseRun; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!payload.run) throw new Error('Release run response missing run data')
      setReleaseRun(payload.run)
      setAcceptanceRun(payload.run.acceptanceRun)
      setDossierRun(payload.run.dossierRun)
      setNotice(payload.run.summary)
    })
  }

  function parseLifecycleBundle(text: string, label: string) {
    const trimmed = text.trim()
    if (!trimmed) return {}
    const parsed = JSON.parse(trimmed) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`${label} must be a JSON object`)
    }
    return parsed as Record<string, unknown>
  }

  function loadLifecycleSubjectIntoForm(subject: AgentLifecycleSubjectRow) {
    setLifecycleSubjectId(subject.id)
    setLifecycleSubjectType(subject.subjectType)
    setLifecycleSubjectName(subject.name)
    setLifecycleSubjectDescription(subject.description)
    setLifecycleOwnerId(subject.ownerId)
    setLifecycleParentId(subject.parentId ?? '')
    setLifecycleStatus(subject.status)
    setLifecycleStateTransferBundle(JSON.stringify(subject.stateTransferBundle ?? {}, null, 2))
    setLifecycleActorId(subject.ownerId)
    setLifecycleNextStatus(subject.status === 'draft' ? 'active' : 'retired')
    setLifecycleReplacementName(`${subject.name} replacement`)
    setLifecycleReplacementOwnerId(subject.ownerId)
    setLifecycleReplacementReason(`replace ${subject.id}`)
    setLifecycleReplacementActivate(true)
    setLifecycleReplacementBundle(JSON.stringify(subject.stateTransferBundle ?? {}, null, 2))
  }

  async function createLifecycleSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('agent-lifecycle-create', async () => {
      const response = await fetch('/api/paac/agent-lifecycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectType: lifecycleSubjectType,
          name: lifecycleSubjectName.trim(),
          description: lifecycleSubjectDescription.trim() || undefined,
          ownerId: lifecycleOwnerId.trim(),
          parentId: lifecycleParentId.trim() || null,
          status: lifecycleStatus,
          stateTransferBundle: parseLifecycleBundle(lifecycleStateTransferBundle, 'Create bundle'),
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { subject?: AgentLifecycleSubjectRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (payload.subject) loadLifecycleSubjectIntoForm(payload.subject)
      await loadSnapshot()
      setNotice(`Lifecycle subject created: ${payload.subject?.name ?? lifecycleSubjectName.trim()}`)
    })
  }

  async function transitionLifecycleSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('agent-lifecycle-transition', async () => {
      const response = await fetch('/api/paac/agent-lifecycle', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: lifecycleSubjectId.trim(),
          nextStatus: lifecycleNextStatus,
          actorId: lifecycleActorId.trim(),
          reason: lifecycleTransitionReason.trim() || undefined,
          stateTransferBundle: parseLifecycleBundle(lifecycleTransitionBundle, 'Transition bundle'),
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { subject?: AgentLifecycleSubjectRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (payload.subject) loadLifecycleSubjectIntoForm(payload.subject)
      await loadSnapshot()
      setNotice(`Lifecycle subject transitioned: ${payload.subject?.name ?? lifecycleSubjectId.trim()}`)
    })
  }

  async function replaceLifecycleSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('agent-lifecycle-replace', async () => {
      const response = await fetch('/api/paac/agent-lifecycle/replace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: lifecycleSubjectId.trim(),
          replacementName: lifecycleReplacementName.trim(),
          actorId: lifecycleActorId.trim(),
          reason: lifecycleReplacementReason.trim() || undefined,
          replacementOwnerId: lifecycleReplacementOwnerId.trim() || undefined,
          activateReplacement: lifecycleReplacementActivate,
          stateTransferBundle: parseLifecycleBundle(lifecycleReplacementBundle, 'Replacement bundle'),
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as {
        replacement?: { source: AgentLifecycleSubjectRow; replacement: AgentLifecycleSubjectRow }
        error?: string
      }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (payload.replacement?.replacement) loadLifecycleSubjectIntoForm(payload.replacement.replacement)
      await loadSnapshot()
      setNotice(`Lifecycle replacement created: ${payload.replacement?.replacement.name ?? lifecycleReplacementName.trim()}`)
    })
  }

  async function quickTransitionLifecycleSubject(
    subject: AgentLifecycleSubjectRow,
    nextStatus: AgentLifecycleStatus,
    reason: string,
    stateTransferBundle: Record<string, unknown>,
  ) {
    await withBusy(`agent-lifecycle-${subject.id}-${nextStatus}`, async () => {
      const response = await fetch('/api/paac/agent-lifecycle', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: subject.id,
          nextStatus,
          actorId: subject.ownerId,
          reason,
          stateTransferBundle,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as { subject?: AgentLifecycleSubjectRow; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (payload.subject) loadLifecycleSubjectIntoForm(payload.subject)
      await loadSnapshot()
      setNotice(`${subject.name}: ${reason}`)
    })
  }

  async function rollbackLifecycleSubject(subject: AgentLifecycleSubjectRow) {
    if (!subject.parentId) {
      setError('Selected subject has no parent to roll back to')
      return
    }
    await withBusy(`agent-lifecycle-${subject.id}-rollback`, async () => {
      const response = await fetch('/api/paac/agent-lifecycle/replace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: subject.id,
          replacementName: `${subject.name} rollback`,
          actorId: subject.ownerId,
          reason: `rollback to parent ${subject.parentId}`,
          replacementOwnerId: subject.ownerId,
          activateReplacement: true,
          stateTransferBundle: {
            kind: 'rollback',
            sourceSubjectId: subject.id,
            targetParentId: subject.parentId,
            releaseChannel: 'rollback',
          },
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as {
        replacement?: { source: AgentLifecycleSubjectRow; replacement: AgentLifecycleSubjectRow }
        error?: string
      }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (payload.replacement?.replacement) loadLifecycleSubjectIntoForm(payload.replacement.replacement)
      await loadSnapshot()
      setNotice(`Rolled back ${subject.name}`)
    })
  }

  async function instantiateTeamTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await withBusy('team-template-instantiate', async () => {
      const response = await fetch('/api/paac/team-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: teamTemplateId,
          teamName: teamTemplateName.trim(),
          ownerId: teamTemplateOwnerId.trim(),
          description: teamTemplateDescription.trim() || undefined,
          parentId: teamTemplateParentId.trim() || null,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as {
        template?: TeamTemplateSummary
        subject?: AgentLifecycleSubjectRow
        error?: string
      }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (payload.subject) loadLifecycleSubjectIntoForm(payload.subject)
      await loadSnapshot()
      setNotice(`Team template instantiated: ${payload.template?.name ?? teamTemplateName.trim()}`)
    })
  }

  function applyTeamTemplate(template: TeamTemplateSummary) {
    setTeamTemplateId(template.id)
    setTeamTemplateName(template.name)
    setTeamTemplateOwnerId(template.ownerId)
    setTeamTemplateDescription(template.description)
  }

  async function withBusy(key: string, action: () => Promise<void>) {
    setBusy(key)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <OpsFrame>
    <main className="h-screen overflow-y-auto bg-transparent">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <section data-ops-reveal className="surface-panel-strong grid gap-4 rounded-[28px] p-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.24em] text-primary">
              PAAC control surface
            </div>
            <div className="space-y-2">
              <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
                PAAC 推进首页
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-[15px]">
                把差异总账、验收、交付和冻结收敛到一张统一的操作页，沿着同一套管理界面继续推进。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/management" className="rounded-full border bg-background/80 px-3.5 py-1.5 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
                <span className="inline-flex items-center gap-2">
                  <ArrowLeft className="size-3.5" />
                  Back to management
                </span>
              </Link>
              <Link href="/docs/paac-progress-home.md" className="rounded-full border bg-background/80 px-3.5 py-1.5 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
                Open progress home
              </Link>
              <Link href="/docs/paac-gap-registry.md" className="rounded-full border bg-background/80 px-3.5 py-1.5 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
                Gap registry
              </Link>
            </div>
          </div>

          <div className="surface-panel rounded-[24px] p-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <StatRow label="Projects" value={projects.length} />
              <StatRow label="Runtime providers" value={providers.length} />
              <StatRow label="Acceptance runs" value={acceptanceRun ? 1 : 0} />
              <StatRow label="Dossier runs" value={dossierRun ? 1 : 0} />
            </div>
            <div className="mt-3 rounded-2xl border bg-background/80 px-4 py-3 sm:col-span-2">
              <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Current project</div>
              <div className="mt-2 text-sm font-medium">{activeProject ? activeProject.name : 'No project selected'}</div>
              <div className="mt-1 text-xs leading-5 text-muted-foreground">
                {activeProject ? activeProject.goal : 'Choose a project below to run acceptance and dossier checks.'}
              </div>
            </div>
          </div>
        </section>

        {error ? <Banner tone="error">{error}</Banner> : null}
        {notice ? <Banner tone="info">{notice}</Banner> : null}

        {loading ? (
          <div className="surface-panel rounded-[28px] p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Loading PAAC views</div>
                <div className="mt-1 text-sm font-medium">Preparing baseline actions, evidence, and usage traces</div>
              </div>
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="h-20 animate-pulse rounded-2xl border bg-background/80" />
              <div className="h-20 animate-pulse rounded-2xl border bg-background/80" />
              <div className="h-20 animate-pulse rounded-2xl border bg-background/80" />
              <div className="h-20 animate-pulse rounded-2xl border bg-background/80" />
            </div>
            <div className="mt-4 h-72 animate-pulse rounded-[24px] border bg-background/80" />
          </div>
        ) : null}

        <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <Panel
            icon={<ClipboardCheck className="size-4 text-muted-foreground" />}
            title="Baseline actions"
            description="Run acceptance and delivery dossier against the selected project."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Acceptance</div>
                  <div className="mt-2 text-sm font-medium">{acceptanceRun ? (acceptanceRun.passed ? 'Passed' : 'Blocked') : 'Not run'}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{acceptanceRun?.summary ?? 'Run enterprise acceptance from this surface.'}</div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Dossier</div>
                  <div className="mt-2 text-sm font-medium">{dossierRun ? (dossierRun.passed ? 'Passed' : 'Blocked') : 'Not run'}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{dossierRun?.summary ?? 'Generate the delivery dossier after acceptance.'}</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void runAcceptance()} disabled={busy?.startsWith('acceptance-')}>
                  {busy?.startsWith('acceptance-') ? <Loader2 className="size-3.5 animate-spin" /> : <ClipboardCheck className="size-3.5" />}
                  Run acceptance
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => void runDossier()} disabled={busy?.startsWith('dossier-')}>
                  {busy?.startsWith('dossier-') ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  Run dossier
                </Button>
                <Button type="button" size="sm" variant="default" onClick={() => void runRelease()} disabled={busy?.startsWith('release-')}>
                  {busy?.startsWith('release-') ? <Loader2 className="size-3.5 animate-spin" /> : <Boxes className="size-3.5" />}
                  Run release
                </Button>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Kpi label="Projects" value={projects.length} />
                <Kpi label="Providers" value={providers.length} />
                <Kpi label="Docs" value={DOC_LINKS.length} />
              </div>
            </div>
          </Panel>

          <Panel
            icon={<Bell className="size-4 text-muted-foreground" />}
            title="Usage trace"
            description="Review token usage and the conversations that currently carry the most run volume."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <Kpi label="Today tokens" value={usageSummary?.today.totalTokens ?? 0} />
                <Kpi label="Week tokens" value={usageSummary?.week.totalTokens ?? 0} />
                <Kpi label="All-time tokens" value={usageSummary?.allTime.totalTokens ?? 0} />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <StatBlock
                  label="Today runs"
                  value={usageSummary?.today.runs ?? 0}
                  sublabel={`${usageSummary?.today.inputTokens ?? 0} in / ${usageSummary?.today.outputTokens ?? 0} out`}
                />
                <StatBlock
                  label="Week runs"
                  value={usageSummary?.week.runs ?? 0}
                  sublabel={`${usageSummary?.week.cacheReadTokens ?? 0} cache read`}
                />
                <StatBlock
                  label="All-time runs"
                  value={usageSummary?.allTime.runs ?? 0}
                  sublabel={`${usageSummary?.allTime.cacheCreationTokens ?? 0} cache create`}
                />
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Top agents</div>
                  <div className="mt-2 grid gap-2">
                    {usageSummary?.byAgent.slice(0, 4).length ? (
                      usageSummary!.byAgent.slice(0, 4).map((item) => (
                        <TraceRow
                          key={item.agentId}
                          label={item.name}
                          value={`${item.totalTokens.toLocaleString()} tokens`}
                          meta={`${item.runs} runs`}
                        />
                      ))
                    ) : (
                      <EmptyState>暂无 usage 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Top models</div>
                  <div className="mt-2 grid gap-2">
                    {usageSummary?.byModel.slice(0, 4).length ? (
                      usageSummary!.byModel.slice(0, 4).map((item) => (
                        <TraceRow
                          key={item.model}
                          label={item.model}
                          value={`${item.totalTokens.toLocaleString()} tokens`}
                          meta={`${item.runs} runs`}
                        />
                      ))
                    ) : (
                      <EmptyState>暂无模型用量。</EmptyState>
                    )}
                  </div>
                </div>
              </div>
              <div className="rounded-xl border bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Top conversations</div>
                    <div className="mt-1 text-sm text-muted-foreground">Use this list to jump into `/audit` when a conversation starts dominating usage.</div>
                  </div>
                  <Link href="/audit" className="rounded-md border px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
                    Open audit
                  </Link>
                </div>
                <div className="mt-3 grid gap-2">
                  {usageSummary?.topConversations.slice(0, 4).length ? (
                    usageSummary!.topConversations.slice(0, 4).map((item) => (
                      <TraceRow
                        key={item.id}
                        label={item.title}
                        value={`${item.totalTokens.toLocaleString()} tokens`}
                        meta={`${item.runs} runs · ${new Date(item.updatedAt).toLocaleDateString()}`}
                      />
                    ))
                  ) : (
                    <EmptyState>暂无对话用量汇总。</EmptyState>
                  )}
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Local compose gate</div>
                  <div className="mt-2 grid gap-2">
                    {composeGateSummary?.checks.length ? (
                      composeGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 compose gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Compose readiness</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Config ready"
                      value={composeGateSummary?.configReady ? 1 : 0}
                      sublabel={composeGateSummary?.configReady ? 'docker compose config passes' : 'compose config blocked'}
                    />
                    <StatBlock
                      label="Daemon ready"
                      value={composeGateSummary?.daemonReady ? 1 : 0}
                      sublabel={composeGateSummary?.daemonReady ? 'daemon reachable' : 'daemon unavailable'}
                    />
                  </div>
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">PostgreSQL bootstrap gate</div>
                  <div className="mt-2 grid gap-2">
                    {postgresqlBootstrapGateSummary?.checks.length ? (
                      postgresqlBootstrapGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 PostgreSQL bootstrap gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Bootstrap stance</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="SQLite first"
                      value={postgresqlBootstrapGateSummary?.sqliteFirst ? 1 : 0}
                      sublabel={postgresqlBootstrapGateSummary?.sqliteFirst ? 'current default' : 'not detected'}
                    />
                    <StatBlock
                      label="Bootstrap plan"
                      value={postgresqlBootstrapGateSummary?.bootstrapPathDefined ? 1 : 0}
                      sublabel={postgresqlBootstrapGateSummary?.bootstrapPathDefined ? 'documented' : 'missing'}
                    />
                  </div>
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  PostgreSQL 现在还不是默认运行时。这个门禁只负责把未来切换的边界、依赖和文档位置固定住。
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Link
                    href="/docs/paac-postgresql-bootstrap.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open bootstrap plan
                  </Link>
                  <Link
                    href="/docs/paac-postgresql-bootstrap-gate.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open bootstrap gate
                  </Link>
                  <Link
                    href="/docs/paac-postgresql-bootstrap-operator.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open bootstrap operator
                  </Link>
                  <Link
                    href="/api/paac/postgresql-bootstrap-gate"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open bootstrap JSON
                  </Link>
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Helm chart gate</div>
                  <div className="mt-2 grid gap-2">
                    {helmChartGateSummary?.checks.length ? (
                      helmChartGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 Helm chart gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Chart scaffold</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Chart scaffold"
                      value={helmChartGateSummary?.chartScaffoldReady ? 1 : 0}
                      sublabel={helmChartGateSummary?.chartScaffoldReady ? 'present' : 'missing'}
                    />
                    <StatBlock
                      label="Template scaffold"
                      value={helmChartGateSummary?.templateScaffoldReady ? 1 : 0}
                      sublabel={helmChartGateSummary?.templateScaffoldReady ? 'present' : 'missing'}
                    />
                  </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/docs/paac-helm-chart.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open chart boundary
                    </Link>
                    <Link
                      href="/api/paac/helm-chart-gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                    Open chart JSON
                  </Link>
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Deploy readiness</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Release flow"
                    value={helmChartDeploySummary?.releaseFlowReady ? 1 : 0}
                    sublabel={helmChartDeploySummary?.releaseFlowReady ? 'docs present' : 'docs incomplete'}
                  />
                  <StatBlock
                    label="Deploy path"
                    value={helmChartDeploySummary?.deployPathReady ? 1 : 0}
                    sublabel={helmChartDeploySummary?.deployPathReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {helmChartDeploySummary?.current ?? 'Helm deploy summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/helm-chart-deploy"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open deploy JSON
                  </Link>
                  <Link
                    href="/docs/paac-helm-chart-operator.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open deploy guide
                  </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">CloudNativePG / Valkey summary</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="SQLite first"
                    value={cloudNativePGValkeySummary?.sqliteFirst ? 1 : 0}
                    sublabel={cloudNativePGValkeySummary?.sqliteFirst ? 'current default' : 'not detected'}
                  />
                  <StatBlock
                    label="Cluster plan"
                    value={cloudNativePGValkeySummary?.clusterHaPlanDefined ? 1 : 0}
                    sublabel={cloudNativePGValkeySummary?.clusterHaPlanDefined ? 'documented' : 'missing'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {cloudNativePGValkeySummary?.current ?? 'CloudNativePG / Valkey summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/cloudnativepg-valkey-summary"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open cluster summary
                  </Link>
                  <Link
                    href="/docs/paac-cloudnativepg-valkey.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open cluster boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">CloudNativePG / Valkey gate</div>
                  <div className="mt-2 grid gap-2">
                    {cloudNativePGValkeyGateSummary?.checks.length ? (
                      cloudNativePGValkeyGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 CloudNativePG / Valkey gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Cluster HA stance</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="SQLite first"
                      value={cloudNativePGValkeyGateSummary?.sqliteFirst ? 1 : 0}
                      sublabel={cloudNativePGValkeyGateSummary?.sqliteFirst ? 'current default' : 'not detected'}
                    />
                    <StatBlock
                      label="HA plan"
                      value={cloudNativePGValkeyGateSummary?.clusterHaPlanDefined ? 1 : 0}
                      sublabel={cloudNativePGValkeyGateSummary?.clusterHaPlanDefined ? 'documented' : 'missing'}
                    />
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/docs/paac-cloudnativepg-valkey.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open data-layer boundary
                    </Link>
                    <Link
                      href="/api/paac/cloudnativepg-valkey-gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open cluster JSON
                    </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Keycloak / Ory Polis summary</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Local auth"
                    value={keycloakOryPolisSummary?.localAuthBoundaryPresent ? 1 : 0}
                    sublabel={keycloakOryPolisSummary?.localAuthBoundaryPresent ? 'present' : 'missing'}
                  />
                  <StatBlock
                    label="External IAM"
                    value={keycloakOryPolisSummary?.externalIamPresent ? 1 : 0}
                    sublabel={keycloakOryPolisSummary?.externalIamPresent ? 'detected' : 'not detected'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {keycloakOryPolisSummary?.current ?? 'Keycloak / Ory Polis summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/keycloak-ory-polis-summary"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open IAM summary
                  </Link>
                  <Link
                    href="/docs/paac-keycloak-ory-polis.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open IAM boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Keycloak / Ory Polis gate</div>
                  <div className="mt-2 grid gap-2">
                    {keycloakOryPolisGateSummary?.checks.length ? (
                      keycloakOryPolisGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 Keycloak / Ory Polis gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Identity stance</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Local auth"
                      value={keycloakOryPolisGateSummary?.localAuthBoundaryPresent ? 1 : 0}
                      sublabel={keycloakOryPolisGateSummary?.localAuthBoundaryPresent ? 'present' : 'missing'}
                    />
                    <StatBlock
                      label="External IAM"
                      value={keycloakOryPolisGateSummary?.externalIamPresent ? 1 : 0}
                      sublabel={keycloakOryPolisGateSummary?.externalIamPresent ? 'detected' : 'not detected'}
                    />
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/docs/paac-keycloak-ory-polis.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open identity boundary
                    </Link>
                    <Link
                      href="/api/paac/keycloak-ory-polis-gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open identity JSON
                    </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OpenBao / ESO summary</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Local secrets"
                    value={openBaoEsoSummary?.localSecretBoundaryPresent ? 1 : 0}
                    sublabel={openBaoEsoSummary?.localSecretBoundaryPresent ? 'present' : 'missing'}
                  />
                  <StatBlock
                    label="External platform"
                    value={openBaoEsoSummary?.externalSecretPlatformPresent ? 1 : 0}
                    sublabel={openBaoEsoSummary?.externalSecretPlatformPresent ? 'detected' : 'not detected'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {openBaoEsoSummary?.current ?? 'OpenBao / ESO summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/openbao-eso-summary"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open secret summary
                  </Link>
                  <Link
                    href="/docs/paac-openbao-eso.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open secret boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OpenBao / ESO gate</div>
                  <div className="mt-2 grid gap-2">
                    {openBaoEsoGateSummary?.checks.length ? (
                      openBaoEsoGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 OpenBao / ESO gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Secret stance</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Local secret"
                      value={openBaoEsoGateSummary?.localSecretBoundaryPresent ? 1 : 0}
                      sublabel={openBaoEsoGateSummary?.localSecretBoundaryPresent ? 'present' : 'missing'}
                    />
                    <StatBlock
                      label="External platform"
                      value={openBaoEsoGateSummary?.externalSecretPlatformPresent ? 1 : 0}
                      sublabel={openBaoEsoGateSummary?.externalSecretPlatformPresent ? 'detected' : 'not detected'}
                    />
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/docs/paac-openbao-eso.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open secret boundary
                    </Link>
                    <Link
                      href="/api/paac/openbao-eso-gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open secret JSON
                    </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OpenFGA / OPA summary</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Local boundary"
                    value={openFgaOpaSummary?.localPermissionBoundaryPresent ? 1 : 0}
                    sublabel={openFgaOpaSummary?.localPermissionBoundaryPresent ? 'present' : 'missing'}
                  />
                  <StatBlock
                    label="Policy plan"
                    value={openFgaOpaSummary?.policyPlanReady ? 1 : 0}
                    sublabel={openFgaOpaSummary?.policyPlanReady ? 'ready' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {openFgaOpaSummary?.current ?? 'OpenFGA / OPA summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/openfga-opa-summary"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open policy summary
                  </Link>
                  <Link
                    href="/docs/paac-openfga-opa.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open policy boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OpenFGA / OPA gate</div>
                  <div className="mt-2 grid gap-2">
                    {openFgaOpaGateSummary?.checks.length ? (
                      openFgaOpaGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 OpenFGA / OPA gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Policy stance</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Local boundary"
                      value={openFgaOpaGateSummary?.localPermissionBoundaryPresent ? 1 : 0}
                      sublabel={openFgaOpaGateSummary?.localPermissionBoundaryPresent ? 'present' : 'missing'}
                    />
                    <StatBlock
                      label="External policy"
                      value={openFgaOpaGateSummary?.externalPolicyEnginePresent ? 1 : 0}
                      sublabel={openFgaOpaGateSummary?.externalPolicyEnginePresent ? 'detected' : 'not detected'}
                    />
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/docs/paac-openfga-opa.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open policy boundary
                    </Link>
                    <Link
                      href="/api/paac/openfga-opa-gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open policy JSON
                    </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">SPIRE summary</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Local identity"
                    value={spireSummary?.localIdentityBoundaryPresent ? 1 : 0}
                    sublabel={spireSummary?.localIdentityBoundaryPresent ? 'present' : 'missing'}
                  />
                  <StatBlock
                    label="Workload plan"
                    value={spireSummary?.workloadIdentityPlanReady ? 1 : 0}
                    sublabel={spireSummary?.workloadIdentityPlanReady ? 'ready' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {spireSummary?.current ?? 'SPIRE summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/spire-summary"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open workload identity summary
                  </Link>
                  <Link
                    href="/docs/paac-spire.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open workload identity boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">SPIRE gate</div>
                  <div className="mt-2 grid gap-2">
                    {spireGateSummary?.checks.length ? (
                      spireGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 SPIRE gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workload identity stance</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Local identity"
                      value={spireGateSummary?.localIdentityBoundaryPresent ? 1 : 0}
                      sublabel={spireGateSummary?.localIdentityBoundaryPresent ? 'present' : 'missing'}
                    />
                    <StatBlock
                      label="SPIRE runtime"
                      value={spireGateSummary?.workloadIdentityControllerPresent ? 1 : 0}
                      sublabel={spireGateSummary?.workloadIdentityControllerPresent ? 'detected' : 'not detected'}
                    />
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/docs/paac-spire.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open workload boundary
                    </Link>
                    <Link
                      href="/api/paac/spire-gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open workload JSON
                    </Link>
                  </div>
                </div>
              </div>
              <div className="grid gap-3 xl:grid-cols-3">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">APISIX / Svix summary</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Gateway plan"
                      value={apisixSvixSummary?.gatewayPlanReady ? 1 : 0}
                      sublabel={apisixSvixSummary?.gatewayPlanReady ? 'ready' : 'future plan only'}
                    />
                    <StatBlock
                      label="Webhook route"
                      value={apisixSvixSummary?.webhookRoutePresent ? 1 : 0}
                      sublabel={apisixSvixSummary?.webhookRoutePresent ? 'present' : 'missing'}
                    />
                  </div>
                  <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                    {apisixSvixSummary?.current ?? 'APISIX / Svix summary unavailable'}
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/api/paac/apisix-svix-summary"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open summary JSON
                    </Link>
                    <Link
                      href="/docs/paac-apisix-svix.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open webhook boundary
                    </Link>
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">APISIX / Svix gate</div>
                  <div className="mt-2 grid gap-2">
                    {apisixSvixGateSummary?.checks.length ? (
                      apisixSvixGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 APISIX / Svix gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Webhook stance</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Webhook route"
                      value={apisixSvixGateSummary?.webhookRoutePresent ? 1 : 0}
                      sublabel={apisixSvixGateSummary?.webhookRoutePresent ? 'present' : 'missing'}
                    />
                    <StatBlock
                      label="Gateway wiring"
                      value={apisixSvixGateSummary?.gatewayWiringPresent ? 1 : 0}
                      sublabel={apisixSvixGateSummary?.gatewayWiringPresent ? 'detected' : 'not detected'}
                    />
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/docs/paac-apisix-svix.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open webhook boundary
                    </Link>
                    <Link
                      href="/api/paac/apisix-svix-gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open webhook JSON
                    </Link>
                  </div>
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Audit / trace / cost gate</div>
                  <div className="mt-2 grid gap-2">
                    {auditTraceCostSummary?.checks.length ? (
                      auditTraceCostSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 audit / trace / cost gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Trace cost estimate</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Estimated micros"
                      value={auditTraceCostSummary?.estimatedTraceCostMicros ?? 0}
                      sublabel="derived from all-time usage"
                    />
                    <div className="rounded-xl border bg-card px-3 py-2.5">
                      <div className="text-[11px] text-muted-foreground">Estimated dollars</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums">
                        ${(auditTraceCostSummary?.estimatedTraceCostDollars ?? 0).toFixed(6)}
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">approx. local trace cost</div>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/audit"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open audit view
                    </Link>
                    <Link
                      href="/api/paac/audit-trace-cost-gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open gate JSON
                    </Link>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                这里的成本只是本地 usage 估算，不是供应商账单；audit 视图和 gate JSON 负责把 trace 侧的证据链固定住。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<ShieldCheck className="size-4 text-muted-foreground" />}
            title="Low-risk tool slice"
            description="Keep the safe auto-dispatch boundary visible and separate from guarded workspace or publish tools."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="Total tools" value={toolSlice?.summary.total ?? 0} />
                <Kpi label="Low-risk" value={toolSlice?.summary.lowRisk ?? 0} />
                <Kpi label="Guarded" value={(toolSlice?.summary.mediumRisk ?? 0) + (toolSlice?.summary.highRisk ?? 0)} />
                <Kpi label="Auto-dispatch" value={toolSlice?.summary.autoDispatchEligible ?? 0} />
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Auto-dispatch eligible</div>
                  <div className="mt-2 grid gap-2">
                    {toolSlice?.lowRiskTools.length ? (
                      toolSlice.lowRiskTools.map((tool) => (
                        <ToolSliceRow
                          key={tool.name}
                          title={tool.title}
                          meta={`${tool.name} · ${tool.category}`}
                          description={tool.description}
                          badge="low risk"
                        />
                      ))
                    ) : (
                      <EmptyState>暂无低风险工具。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Guarded tools</div>
                  <div className="mt-2 grid gap-2">
                    {toolSlice?.guardedTools.length ? (
                      toolSlice.guardedTools.map((tool) => (
                        <ToolSliceRow
                          key={tool.name}
                          title={tool.title}
                          meta={`${tool.name} · ${tool.category}`}
                          description={tool.description}
                          badge={tool.riskLevel}
                        />
                      ))
                    ) : (
                      <EmptyState>暂无受控工具。</EmptyState>
                    )}
                  </div>
                </div>
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                低风险工具只覆盖读、报、问答和计划类动作；写入、shell、发布和仿真仍保留明确的受控边界。
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Link
                  href="/docs/paac-tool-slice.md"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open tool slice guide
                </Link>
                <Link
                  href="/api/paac/tool-slice"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open tool slice JSON
                </Link>
                <Link
                  href="/api/paac/tool-slice-gate"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open tool slice gate
                </Link>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Gate</div>
                  <div className="mt-2 grid gap-2">
                    {toolSliceGateSummary?.checks.length ? (
                      toolSliceGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 tool slice gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Gate summary</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Passed"
                      value={toolSliceGateSummary?.passedSignals ?? 0}
                      sublabel={`/ ${toolSliceGateSummary?.totalSignals ?? 0} signals`}
                    />
                    <StatBlock
                      label="Failed"
                      value={toolSliceGateSummary?.failedSignals ?? 0}
                      sublabel={toolSliceGateSummary?.failedSignals ? 'boundary drift' : 'boundary intact'}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Panel>

          <Panel
            icon={<Activity className="size-4 text-muted-foreground" />}
            title="Observability baseline"
            description="Track OTel configuration, audit freshness, project event freshness, and the SLOs that matter for this local control surface."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="Uptime" value={observabilitySummary?.uptimeSeconds ?? 0} />
                <Kpi label="Audit events" value={observabilitySummary?.taskEvents.total ?? 0} />
                <Kpi label="Usage coverage" value={observabilitySummary?.agentRuns.usageCoveragePercent ?? 0} />
                <Kpi label="OTel" value={observabilitySummary?.otelConfigured ? 1 : 0} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <StatBlock
                  label="Platform"
                  value={observabilitySummary?.platform ? 1 : 0}
                  sublabel={observabilitySummary?.platform ?? 'unknown'}
                />
                <StatBlock
                  label="DB health"
                  value={observabilitySummary?.dbHealthy ? 1 : 0}
                  sublabel={observabilitySummary?.dbHealthy ? 'read path healthy' : 'read path degraded'}
                />
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OTel config</div>
                  <div className="mt-2 grid gap-2 text-xs text-muted-foreground">
                    <TraceRow
                      label="Exporter endpoint"
                      value={observabilitySummary?.otelEndpoint ?? 'unset'}
                      meta={observabilitySummary?.otelConfigured ? 'configured' : 'not configured'}
                    />
                    <TraceRow
                      label="Service name"
                      value={observabilitySummary?.otelServiceName ?? 'unset'}
                      meta={observabilitySummary?.otelConfigured ? 'configured' : 'not configured'}
                    />
                    <TraceRow
                      label="Latest task event"
                      value={
                        observabilitySummary?.taskEvents.latestAgeMinutes === null
                          ? 'n/a'
                          : `${observabilitySummary?.taskEvents.latestAgeMinutes ?? 0}m ago`
                      }
                      meta={
                        observabilitySummary?.taskEvents.latestCreatedAt
                          ? new Date(observabilitySummary.taskEvents.latestCreatedAt).toLocaleString()
                          : 'no task events'
                      }
                    />
                    <TraceRow
                      label="Latest project event"
                      value={
                        observabilitySummary?.projectEvents.latestAgeMinutes === null
                          ? 'n/a'
                          : `${observabilitySummary?.projectEvents.latestAgeMinutes ?? 0}m ago`
                      }
                      meta={
                        observabilitySummary?.projectEvents.latestCreatedAt
                          ? new Date(observabilitySummary.projectEvents.latestCreatedAt).toLocaleString()
                          : 'no project events'
                      }
                    />
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">SLOs</div>
                  <div className="mt-2 grid gap-2">
                    {observabilitySummary?.slo.length ? (
                      observabilitySummary.slo.map((item) => (
                        <SloRow key={item.id} slo={item} />
                      ))
                    ) : (
                      <EmptyState>暂无 SLO 数据。</EmptyState>
                    )}
                  </div>
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Gate</div>
                  <div className="mt-2 grid gap-2">
                    {observabilityGateSummary?.checks.length ? (
                      observabilityGateSummary.checks.map((check) => (
                        <GateCheckRow key={check.id} check={check} />
                      ))
                    ) : (
                      <EmptyState>暂无 observability gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Gate summary</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Passed"
                      value={observabilityGateSummary?.passedSignals ?? 0}
                      sublabel={`/ ${observabilityGateSummary?.totalSignals ?? 0} signals`}
                    />
                    <StatBlock
                      label="Failed"
                      value={observabilityGateSummary?.failedSignals ?? 0}
                      sublabel={observabilityGateSummary?.otelConfigured ? 'OTel config present' : 'OTel config missing'}
                    />
                  </div>
                </div>
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                这层不是外部 OTel collector 的替代，而是把本地可观测信号、SLO 口径和 collector 接入边界先固定下来。
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Link
                  href="/docs/paac-otel-slo.md"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open OTel baseline
                </Link>
              <Link
                href="/api/observability/summary"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open observability summary
              </Link>
              <Link
                href="/docs/paac-observability-operator.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open operator guide
              </Link>
                <Link
                  href="/docs/paac-otel-slo-collector.md"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open collector boundary
                </Link>
                <Link
                  href="/docs/paac-otel-slo-gate.md"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open observability gate doc
                </Link>
                <Link
                  href="/api/observability/gate"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open observability gate
                </Link>
              </div>
            </div>
          </Panel>

          <Panel
            icon={<ShieldCheck className="size-4 text-muted-foreground" />}
            title="Supply chain baseline"
            description="Track dependency inventory, SBOM fragment, and the attestation gap that still keeps provenance external."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="Deps" value={supplyChainSummary?.directDependencyCount ?? 0} />
                <Kpi label="Dev deps" value={supplyChainSummary?.devDependencyCount ?? 0} />
                <Kpi label="SBOM ready" value={supplyChainSummary?.sbomReady ? 1 : 0} />
                <Kpi label="Provenance" value={supplyChainSummary?.provenanceReady ? 1 : 0} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <StatBlock
                  label="SBOM fragment"
                  value={supplyChainSbom?.ready ? 1 : 0}
                  sublabel={supplyChainSbom ? `${supplyChainSbom.componentCount} components ready` : 'SBOM fragment unavailable'}
                />
                <StatBlock
                  label="Export format"
                  value={supplyChainSbom ? 1 : 0}
                  sublabel={supplyChainSbom?.format ?? 'paac-sbom-fragment-v1'}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <StatBlock
                  label="Package"
                  value={supplyChainSummary?.packageName ? 1 : 0}
                  sublabel={supplyChainSummary?.packageName ?? 'unknown'}
                />
                <StatBlock
                  label="Lockfile"
                  value={supplyChainSummary?.lockfilePresent ? 1 : 0}
                  sublabel={supplyChainSummary?.lockfilePresent ? 'pnpm-lock.yaml present' : 'pnpm-lock.yaml missing'}
                />
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Dependency inventory</div>
                  <div className="mt-2 grid gap-2">
                    {supplyChainSummary?.topDependencies.length ? (
                      supplyChainSummary.topDependencies.map((dep) => (
                        <SupplyChainRow
                          key={`${dep.source}:${dep.name}`}
                          name={dep.name}
                          version={dep.version}
                          source={dep.source}
                        />
                      ))
                    ) : (
                      <EmptyState>暂无依赖清单。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
                  <div className="mt-2 grid gap-2">
                    {supplyChainSummary?.controls.length ? (
                      supplyChainSummary.controls.map((control) => (
                        <div key={control} className="rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                          {control}
                        </div>
                      ))
                    ) : (
                      <EmptyState>暂无供应链控制项。</EmptyState>
                    )}
                  </div>
                  <div className="mt-3">
                    <Link
                      href="/api/supply-chain/summary"
                      className="inline-flex w-full items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open supply chain summary
                    </Link>
                  </div>
                  <div className="mt-2">
                    <Link
                      href="/api/supply-chain/sbom"
                      className="inline-flex w-full items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open SBOM fragment export
                    </Link>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/docs/paac-supply-chain.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open execution form
                    </Link>
                    <Link
                      href="/api/supply-chain/gate"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open gate JSON
                    </Link>
                  </div>
                  <div className="mt-2">
                    <Link
                      href="/docs/paac-supply-chain-evidence.md"
                      className="inline-flex w-full items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open evidence ledger
                    </Link>
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Gate</div>
                  <div className="mt-2 grid gap-2">
                    {supplyChainGateSummary?.checks.length ? (
                      supplyChainGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 supply chain gate 数据。</EmptyState>
                    )}
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Audit"
                      value={supplyChainGateSummary?.auditReady ? 1 : 0}
                      sublabel={supplyChainGateSummary?.auditReady ? 'audit probe passed' : 'audit probe blocked'}
                    />
                    <StatBlock
                      label="Provenance"
                      value={supplyChainGateSummary?.provenanceReady ? 1 : 0}
                      sublabel={supplyChainGateSummary?.provenanceReady ? 'attested' : 'awaiting attestation'}
                    />
                  </div>
                </div>
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                当前已经有本地 SBOM 片段和 audit / provenance 门禁框架；provenance 仍停留在位点收口，外部 attestation 还没接上。
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Provenance slot</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StatBlock
                      label="Slot defined"
                      value={supplyChainProvenanceSlotSummary?.slotDefined ? 1 : 0}
                      sublabel={supplyChainProvenanceSlotSummary?.slotDefined ? 'documented' : 'missing'}
                    />
                    <StatBlock
                      label="External attestation"
                      value={supplyChainProvenanceSlotSummary?.externalAttestationReady ? 1 : 0}
                      sublabel={supplyChainProvenanceSlotSummary?.externalAttestationReady ? 'ready' : 'awaiting attestation'}
                    />
                  </div>
                  <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                    {supplyChainProvenanceSlotSummary?.current ?? 'Provenance slot unavailable'}
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Link
                      href="/api/supply-chain/provenance-slot"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open provenance slot JSON
                    </Link>
                    <Link
                      href="/docs/paac-supply-chain-provenance-slot.md"
                      className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    >
                      Open provenance slot doc
                    </Link>
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Provenance controls</div>
                  <div className="mt-2 grid gap-2">
                    {supplyChainProvenanceSlotSummary?.controls.length ? (
                      supplyChainProvenanceSlotSummary.controls.map((control) => (
                        <div key={control} className="rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                          {control}
                        </div>
                      ))
                    ) : (
                      <EmptyState>暂无 provenance slot 控制项。</EmptyState>
                    )}
                  </div>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Link
                  href="/docs/paac-supply-chain.md"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open supply chain baseline
                </Link>
                <Link
                  href="/docs/paac-supply-chain-gate.md"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open supply chain gate
                </Link>
                <Link
                  href="/api/supply-chain/gate"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open supply chain JSON
                </Link>
              </div>
            </div>
          </Panel>

          <Panel
            icon={<Boxes className="size-4 text-muted-foreground" />}
            title="Artifact store"
            description="Keep artifact storage, versioning, preview, export, and delete surfaces tied together."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="Artifacts" value={artifactStoreGateSummary?.totalArtifacts ?? 0} />
                <Kpi label="Versioned" value={artifactStoreGateSummary?.versionedArtifacts ?? 0} />
                <Kpi label="Chains" value={artifactStoreGateSummary?.versionChains ?? 0} />
                <Kpi label="Types" value={artifactStoreGateSummary?.typeCounts.length ?? 0} />
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Gate</div>
                  <div className="mt-2 grid gap-2">
                    {artifactStoreGateSummary?.checks.length ? (
                      artifactStoreGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                    ) : (
                      <EmptyState>暂无 artifact store gate 数据。</EmptyState>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Latest artifact</div>
                  <div className="mt-2 grid gap-2">
                    {artifactStoreGateSummary?.latestArtifact ? (
                      <>
                        <TraceRow
                          label={artifactStoreGateSummary.latestArtifact.title}
                          value={`v${artifactStoreGateSummary.latestArtifact.version}`}
                          meta={`${artifactStoreGateSummary.latestArtifact.type} · ${artifactStoreGateSummary.latestArtifact.conversationTitle ?? 'no conversation title'}`}
                        />
                        <div className="grid gap-2 sm:grid-cols-2">
                          {artifactStoreGateSummary.typeCounts.length ? (
                            artifactStoreGateSummary.typeCounts.map((item) => (
                              <StatBlock
                                key={item.type}
                                label={item.type}
                                value={item.count}
                                sublabel="artifact type count"
                              />
                            ))
                          ) : (
                            <EmptyState>暂无类型分布。</EmptyState>
                          )}
                        </div>
                      </>
                    ) : (
                      <EmptyState>暂无 artifact 样本。</EmptyState>
                    )}
                  </div>
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-[1.4fr_0.6fr]">
                <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  Artifact Store 已把列表、详情、版本链、导出和预览面板统一收口。当前样本里还没有多版本链，但编辑提交路径已经在代码里打通。
                </div>
                <div className="grid gap-2">
                  <Link
                    href="/"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open artifact workspace
                  </Link>
                  <Link
                    href="/api/artifacts"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open artifact list API
                  </Link>
                  <Link
                    href="/docs/paac-artifact-store.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open artifact manual
                  </Link>
                </div>
              </div>
            </div>
          </Panel>

          <Panel
            icon={<ShieldAlert className="size-4 text-muted-foreground" />}
            title="Security test suite"
            description="Verify command blacklist coverage, cross-platform isolation, and provider smoke readiness in one place."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="POSIX rules" value={securitySuiteSummary?.commandPolicy.posixPatterns ?? 0} />
                <Kpi label="Windows rules" value={securitySuiteSummary?.commandPolicy.windowsPatterns ?? 0} />
                <Kpi label="Blocked samples" value={securitySuiteSummary?.commandPolicy.blockedSamplePasses ?? 0} />
                <Kpi label="Provider smoke" value={securitySuiteSummary?.providerSmoke.automatedReady ? 1 : 0} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <StatBlock
                  label="Allowed samples"
                  value={securitySuiteSummary?.commandPolicy.allowedSamplePasses ?? 0}
                  sublabel={`${securitySuiteSummary?.commandPolicy.allowedSamples ?? 0} cross-platform checks`}
                />
                <div className="rounded-xl border bg-card px-3 py-2.5">
                  <div className="text-[11px] text-muted-foreground">Host platform</div>
                  <div className="mt-1 text-xl font-semibold tabular-nums">{securitySuiteSummary?.platform ?? 'posix'}</div>
                  <div className="mt-1 text-[11px] text-muted-foreground">Command policy is evaluated against this host.</div>
                </div>
              </div>
              <div className="grid gap-2">
                {securitySuiteSummary?.checks.length ? (
                  securitySuiteSummary.checks.map((check) => <SecurityCheckRow key={check.id} check={check} />)
                ) : (
                  <EmptyState>暂无安全套件摘要。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                {securitySuiteSummary?.providerSmoke.skipReason ?? '安全套件会把 provider smoke 的缺失项明确列出来。'}
              </div>
            </div>
          </Panel>

          <Panel
            icon={<ShieldCheck className="size-4 text-muted-foreground" />}
            title="Tenant isolation suite"
            description="Verify projectId scoping, workspace allowlists, and agent permission boundaries in one place."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="Project scope" value={tenantIsolationSuiteSummary?.projectScopedSignals ?? 0} />
                <Kpi label="Workspace guards" value={tenantIsolationSuiteSummary?.workspaceGuardSignals ?? 0} />
                <Kpi label="Agent boundary" value={tenantIsolationSuiteSummary?.agentBoundarySignals ?? 0} />
                <Kpi label="Control surface" value={tenantIsolationSuiteSummary?.controlSurfaceSignals ?? 0} />
              </div>
              <div className="grid gap-2">
                {tenantIsolationSuiteSummary?.checks.length ? (
                  tenantIsolationSuiteSummary.checks.map((check) => <SecurityCheckRow key={check.id} check={check} />)
                ) : (
                  <EmptyState>暂无 tenant isolation 摘要。</EmptyState>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {tenantIsolationSuiteSummary?.scenarios.length ? (
                  tenantIsolationSuiteSummary.scenarios.map((scenario) => (
                    <div key={scenario.id} className="rounded-xl border bg-card p-3">
                      <div className="text-sm font-medium">{scenario.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{scenario.description}</div>
                      <div className="mt-2 text-[11px] text-muted-foreground">{scenario.expectedShape}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState>暂无 tenant isolation 场景。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                租户隔离套件不是新建一套多租户中间件，而是把 project、workspace、agent 三层边界明确汇总并可复核。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<Boxes className="size-4 text-muted-foreground" />}
            title="Agent release run"
            description="Keep release composition, runtime identity, and release-note templates visible from the control surface."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="Release" value={releaseRunSuiteSummary?.releaseSignals ?? 0} />
                <Kpi label="Runtime" value={releaseRunSuiteSummary?.runtimeSignals ?? 0} />
                <Kpi label="Docs" value={releaseRunSuiteSummary?.docsSignals ?? 0} />
                <Kpi label="Control" value={releaseRunSuiteSummary?.controlSurfaceSignals ?? 0} />
              </div>
              <div className="grid gap-2">
                {releaseRunSuiteSummary?.checks.length ? (
                  releaseRunSuiteSummary.checks.map((check) => <SecurityCheckRow key={check.id} check={check} />)
                ) : (
                  <EmptyState>暂无 release run 摘要。</EmptyState>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {releaseRunSuiteSummary?.scenarios.length ? (
                  releaseRunSuiteSummary.scenarios.map((scenario) => (
                    <div key={scenario.id} className="rounded-xl border bg-card p-3">
                      <div className="text-sm font-medium">{scenario.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{scenario.description}</div>
                      <div className="mt-2 text-[11px] text-muted-foreground">{scenario.expectedShape}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState>暂无 release run 场景。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                这里不是单独把 acceptance / dossier 摆在一起，而是把 release identity、模板、runbook 和控制入口都收束到一个 release run 面。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<TriangleAlert className="size-4 text-muted-foreground" />}
            title="GitOps / Argo Rollouts"
            description="Keep rollout boundary, local release gate, and GitOps absence visible from the control surface."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-5">
                <Kpi label="Plan" value={gitOpsRolloutsSummary?.gitOpsPlanReady ? 1 : 0} />
                <Kpi label="Signals" value={gitOpsRolloutsGateSummary?.totalSignals ?? 0} />
                <Kpi label="Pass" value={gitOpsRolloutsGateSummary?.passedSignals ?? 0} />
                <Kpi label="Warn" value={(gitOpsRolloutsGateSummary?.totalSignals ?? 0) - (gitOpsRolloutsGateSummary?.passedSignals ?? 0) - (gitOpsRolloutsGateSummary?.failedSignals ?? 0)} />
                <Kpi label="Fail" value={gitOpsRolloutsGateSummary?.failedSignals ?? 0} />
              </div>
              <div className="grid gap-2">
                {gitOpsRolloutsGateSummary?.checks.length ? (
                  gitOpsRolloutsGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                ) : (
                  <EmptyState>暂无 GitOps / Argo Rollouts gate 数据。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card p-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Rollout summary</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="GitOps plan"
                    value={gitOpsRolloutsSummary?.gitOpsPlanReady ? 1 : 0}
                    sublabel={gitOpsRolloutsSummary?.gitOpsPlanReady ? 'ready' : 'future plan only'}
                  />
                  <StatBlock
                    label="Controller"
                    value={gitOpsRolloutsSummary?.gitOpsControllerPresent ? 1 : 0}
                    sublabel={gitOpsRolloutsSummary?.gitOpsControllerPresent ? 'detected' : 'not detected'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {gitOpsRolloutsSummary?.current ?? 'GitOps / Argo Rollouts summary unavailable'}
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Current stance</div>
                  <div className="mt-2 text-sm font-medium">
                    {gitOpsRolloutsGateSummary?.gitOpsControllerPresent ? 'Controller detected' : 'Controller not detected'}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {gitOpsRolloutsGateSummary?.rolloutResourcePresent ? 'Rollout resource detected' : 'Rollout resource not detected'}
                  </div>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Release baseline</div>
                  <div className="mt-2 text-sm font-medium">
                    {gitOpsRolloutsGateSummary?.localReleaseBaselinePresent ? 'Local release baseline present' : 'Local release baseline missing'}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {gitOpsRolloutsGateSummary?.freezeBaselinePresent ? 'Freeze baseline present' : 'Freeze baseline missing'}
                    {' · '}
                    {gitOpsRolloutsGateSummary?.releaseNoteTemplatePresent ? 'Release note template present' : 'Release note template missing'}
                  </div>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Link
                  href="/api/paac/gitops-rollouts-summary"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open rollout summary
                </Link>
                <Link
                  href="/docs/paac-gitops-rollouts.md"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open rollout boundary
                </Link>
                <Link
                  href="/api/paac/gitops-rollouts-gate"
                  className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Open rollout JSON
                </Link>
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                这里明确显示 GitOps 仍是待引入能力，当前可复核的仍是本地 release gate、freeze baseline 和 release note 模板。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<FolderKanban className="size-4 text-muted-foreground" />}
            title="Tenant context"
            description="Keep the active project, release, dossier, and acceptance context visible in one baseline."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="Identity" value={tenantContextSummary?.identitySignals ?? 0} />
                <Kpi label="Runtime" value={tenantContextSummary?.runtimeSignals ?? 0} />
                <Kpi label="Management" value={tenantContextSummary?.managementSignals ?? 0} />
                <Kpi label="Docs" value={tenantContextSummary?.documentationSignals ?? 0} />
              </div>
              <div className="grid gap-2">
                {tenantContextSummary?.checks.length ? (
                  tenantContextSummary.checks.map((check) => <TenantContextRow key={check.id} check={check} />)
                ) : (
                  <EmptyState>暂无 tenant context 摘要。</EmptyState>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {tenantContextSummary?.scenarios.length ? (
                  tenantContextSummary.scenarios.map((scenario) => (
                    <div key={scenario.id} className="rounded-xl border bg-card p-3">
                      <div className="text-sm font-medium">{scenario.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{scenario.description}</div>
                      <div className="mt-2 text-[11px] text-muted-foreground">{scenario.expectedShape}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState>暂无 tenant context 场景。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                Tenant context 不引入新中间件，而是把 active project 如何穿过 project、release、dossier 和 acceptance 固定成一条可检查链路。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<ClipboardCheck className="size-4 text-muted-foreground" />}
            title="Agent eval gate"
            description="Validate task result parsing and evaluation outcomes against representative positive and negative cases."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <Kpi label="Total cases" value={agentEvalGateSummary?.totalCases ?? 0} />
                <Kpi label="Passed cases" value={agentEvalGateSummary?.passedCases ?? 0} />
                <Kpi label="Failed cases" value={agentEvalGateSummary?.failedCases ?? 0} />
              </div>
              <div className="grid gap-2">
                {agentEvalGateSummary?.checks.length ? (
                  agentEvalGateSummary.checks.map((check) => <EvalGateRow key={check.id} check={check} />)
                ) : (
                  <EmptyState>暂无 eval gate 摘要。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                该门禁复用 `task-result-report` 的真实判定逻辑，不单独维护一套平行评估规则。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<Activity className="size-4 text-muted-foreground" />}
            title="Capacity harness"
            description="Measure the current local load envelope from the real data model and review the busiest spots."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <Kpi label="Total records" value={capacityHarnessSummary?.totalRecords ?? 0} />
                <Kpi label="Load score" value={capacityHarnessSummary?.loadScore ?? 0} />
                <Kpi label="Scenarios" value={capacityHarnessSummary?.scenarios.length ?? 0} />
              </div>
              <div className="grid gap-2">
                {capacityHarnessSummary?.metrics.length ? (
                  capacityHarnessSummary.metrics.map((metric) => <CapacityMetricRow key={metric.id} metric={metric} />)
                ) : (
                  <EmptyState>暂无容量摘要。</EmptyState>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {capacityHarnessSummary?.scenarios.length ? (
                  capacityHarnessSummary.scenarios.map((scenario) => (
                    <div key={scenario.id} className="rounded-xl border bg-card p-3">
                      <div className="text-sm font-medium">{scenario.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{scenario.description}</div>
                      <div className="mt-2 text-[11px] text-muted-foreground">{scenario.expectedShape}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState>暂无压测场景。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                容量 harness 只看本地真实表规模和密度，用来先卡住“当前仓库能承受的负载形状”。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<TriangleAlert className="size-4 text-muted-foreground" />}
            title="Chaos suite"
            description="Check abort, timeout, cleanup, and recovery coverage across the current runtime surfaces."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <Kpi label="Signals" value={chaosSuiteSummary?.totalSignals ?? 0} />
                <Kpi label="Passed" value={chaosSuiteSummary?.passedSignals ?? 0} />
                <Kpi label="Failed" value={chaosSuiteSummary?.failedSignals ?? 0} />
              </div>
              <div className="grid gap-2">
                {chaosSuiteSummary?.checks.length ? (
                  chaosSuiteSummary.checks.map((check) => <ChaosCheckRow key={check.id} check={check} />)
                ) : (
                  <EmptyState>暂无 chaos 摘要。</EmptyState>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {chaosSuiteSummary?.scenarios.length ? (
                  chaosSuiteSummary.scenarios.map((scenario) => (
                    <div key={scenario.id} className="rounded-xl border bg-card p-3">
                      <div className="text-sm font-medium">{scenario.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{scenario.description}</div>
                      <div className="mt-2 text-[11px] text-muted-foreground">{scenario.expectedShape}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState>暂无 chaos 场景。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                Chaos suite 重点不是注入新故障，而是确认 abort、timeout 和 recovery 路径都能被看见和回收。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<Boxes className="size-4 text-muted-foreground" />}
            title="Standard acceptance suite"
            description="Validate fixed multi-agent scenarios with explicit cost ceilings, recovery requirements, and hard gates."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <Kpi label="Scenarios" value={standardAcceptanceSuiteSummary?.scenarioCount ?? 0} />
                <Kpi label="Multi-agent" value={standardAcceptanceSuiteSummary?.multiAgentScenarioCount ?? 0} />
                <Kpi label="Max cost" value={Math.round((standardAcceptanceSuiteSummary?.maxScenarioCostMicros ?? 0) / 1_000_000)} />
              </div>
              <div className="grid gap-2">
                {standardAcceptanceSuiteSummary?.checks.length ? (
                  standardAcceptanceSuiteSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
                ) : (
                  <EmptyState>暂无标准验收摘要。</EmptyState>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {standardAcceptanceSuiteSummary?.scenarios.length ? (
                  standardAcceptanceSuiteSummary.scenarios.map((scenario) => (
                    <div key={scenario.id} className="rounded-xl border bg-card p-3">
                      <div className="text-sm font-medium">{scenario.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{scenario.description}</div>
                      <div className="mt-2 text-[11px] text-muted-foreground">
                        agents: {scenario.agentCount} · budget: {scenario.maxCostMicros.toLocaleString()} micros
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">{scenario.recoveryRequirement}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState>暂无标准验收场景。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                标准验收场景集把固定多 Agent 协作、预算上限和恢复要求收口成一条独立基线，便于复跑和对照。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<Activity className="size-4 text-muted-foreground" />}
            title="Agent Studio"
            description="Create lifecycle subjects, transition them through release states, and replace drained instances with state transfer evidence."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-4">
                <Kpi label="Subjects" value={agentLifecycleSummary?.totals.subjects ?? 0} />
                <Kpi label="Events" value={agentLifecycleSummary?.totals.events ?? 0} />
                <Kpi label="Active" value={agentLifecycleSummary?.totals.byStatus.active ?? 0} />
                <Kpi label="Draining" value={agentLifecycleSummary?.totals.byStatus.draining ?? 0} />
              </div>

              <div className="grid gap-3 xl:grid-cols-[1fr_1fr]">
                <form onSubmit={(event) => void createLifecycleSubject(event)} className="grid gap-2 rounded-xl border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium">Create subject</div>
                      <div className="text-xs text-muted-foreground">Definition / version / instance / team 统一进同一生命周期账本。</div>
                    </div>
                    <div className="rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {lifecycleSubjectType}
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="grid gap-1 text-xs font-medium">
                      Subject type
                      <select
                        value={lifecycleSubjectType}
                        onChange={(event) => setLifecycleSubjectType(event.currentTarget.value as LifecycleSubjectTypeOption)}
                        className="h-9 rounded-md border bg-background px-2 text-sm font-normal"
                      >
                        <option value="definition">definition</option>
                        <option value="version">version</option>
                        <option value="instance">instance</option>
                        <option value="team">team</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Status
                      <select
                        value={lifecycleStatus}
                        onChange={(event) => setLifecycleStatus(event.currentTarget.value as AgentLifecycleStatus)}
                        className="h-9 rounded-md border bg-background px-2 text-sm font-normal"
                      >
                        <option value="draft">draft</option>
                        <option value="active">active</option>
                        <option value="draining">draining</option>
                        <option value="terminated">terminated</option>
                        <option value="retired">retired</option>
                      </select>
                    </label>
                  </div>
                  <label className="grid gap-1 text-xs font-medium">
                    Name
                    <input
                      value={lifecycleSubjectName}
                      onChange={(event) => setLifecycleSubjectName(event.currentTarget.value)}
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                      placeholder="Core Agent v1"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-medium">
                    Owner ID
                    <input
                      value={lifecycleOwnerId}
                      onChange={(event) => setLifecycleOwnerId(event.currentTarget.value)}
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                      placeholder="owner-1"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-medium">
                    Parent ID
                    <input
                      value={lifecycleParentId}
                      onChange={(event) => setLifecycleParentId(event.currentTarget.value)}
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                      placeholder="alc_root or prior subject"
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-medium">
                    Description
                    <textarea
                      value={lifecycleSubjectDescription}
                      onChange={(event) => setLifecycleSubjectDescription(event.currentTarget.value)}
                      className="min-h-20 rounded-md border bg-background px-3 py-2 text-sm"
                      placeholder="Release definition / runnable version / instance handoff notes"
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-medium">
                    State transfer bundle JSON
                    <textarea
                      value={lifecycleStateTransferBundle}
                      onChange={(event) => setLifecycleStateTransferBundle(event.currentTarget.value)}
                      className="min-h-24 rounded-md border bg-background px-3 py-2 font-mono text-xs"
                      placeholder='{"release":"v1.0.0"}'
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" variant="default" disabled={busy === 'agent-lifecycle-create'}>
                      {busy === 'agent-lifecycle-create' ? <Loader2 className="size-3.5 animate-spin" /> : <Boxes className="size-3.5" />}
                      Create subject
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setLifecycleSubjectType('definition')
                        setLifecycleSubjectName('')
                        setLifecycleSubjectDescription('')
                        setLifecycleOwnerId('')
                        setLifecycleParentId('')
                        setLifecycleStatus('draft')
                        setLifecycleStateTransferBundle('{}')
                      }}
                    >
                      Reset
                    </Button>
                  </div>
                </form>

                <div className="grid gap-2 rounded-xl border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium">Operate subject</div>
                      <div className="text-xs text-muted-foreground">Transition 或 replace 之前，先从右侧列表选中一个 subject 填入表单。</div>
                    </div>
                    <div className="rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      selected {lifecycleSubjectId ? lifecycleSubjectId : 'none'}
                    </div>
                  </div>
                  <form onSubmit={(event) => void transitionLifecycleSubject(event)} className="grid gap-2 rounded-xl border bg-background p-3">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Transition</div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 text-xs font-medium">
                        Subject ID
                        <input
                          value={lifecycleSubjectId}
                          onChange={(event) => setLifecycleSubjectId(event.currentTarget.value)}
                          className="h-9 rounded-md border bg-background px-3 text-sm"
                          placeholder="alc_..."
                          required
                        />
                      </label>
                      <label className="grid gap-1 text-xs font-medium">
                        Actor ID
                        <input
                          value={lifecycleActorId}
                          onChange={(event) => setLifecycleActorId(event.currentTarget.value)}
                          className="h-9 rounded-md border bg-background px-3 text-sm"
                          placeholder="owner-1"
                          required
                        />
                      </label>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 text-xs font-medium">
                        Next status
                        <select
                          value={lifecycleNextStatus}
                          onChange={(event) => setLifecycleNextStatus(event.currentTarget.value as AgentLifecycleStatus)}
                          className="h-9 rounded-md border bg-background px-2 text-sm font-normal"
                        >
                          <option value="draft">draft</option>
                          <option value="active">active</option>
                          <option value="draining">draining</option>
                          <option value="terminated">terminated</option>
                          <option value="retired">retired</option>
                        </select>
                      </label>
                      <label className="grid gap-1 text-xs font-medium">
                        Reason
                        <input
                          value={lifecycleTransitionReason}
                          onChange={(event) => setLifecycleTransitionReason(event.currentTarget.value)}
                          className="h-9 rounded-md border bg-background px-3 text-sm"
                          placeholder="drain before replacement"
                        />
                      </label>
                    </div>
                    <label className="grid gap-1 text-xs font-medium">
                      Transition bundle JSON
                      <textarea
                        value={lifecycleTransitionBundle}
                        onChange={(event) => setLifecycleTransitionBundle(event.currentTarget.value)}
                        className="min-h-20 rounded-md border bg-background px-3 py-2 font-mono text-xs"
                        placeholder='{"cursor":12}'
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" size="sm" disabled={busy === 'agent-lifecycle-transition'}>
                        {busy === 'agent-lifecycle-transition' ? <Loader2 className="size-3.5 animate-spin" /> : <Activity className="size-3.5" />}
                        Transition
                      </Button>
                    </div>
                  </form>

                  <form onSubmit={(event) => void replaceLifecycleSubject(event)} className="grid gap-2 rounded-xl border bg-background p-3">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Replace</div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 text-xs font-medium">
                        Subject ID
                        <input
                          value={lifecycleSubjectId}
                          onChange={(event) => setLifecycleSubjectId(event.currentTarget.value)}
                          className="h-9 rounded-md border bg-background px-3 text-sm"
                          placeholder="alc_..."
                          required
                        />
                      </label>
                      <label className="grid gap-1 text-xs font-medium">
                        Replacement owner
                        <input
                          value={lifecycleReplacementOwnerId}
                          onChange={(event) => setLifecycleReplacementOwnerId(event.currentTarget.value)}
                          className="h-9 rounded-md border bg-background px-3 text-sm"
                          placeholder="owner-1"
                        />
                      </label>
                    </div>
                    <label className="grid gap-1 text-xs font-medium">
                      Replacement name
                      <input
                        value={lifecycleReplacementName}
                        onChange={(event) => setLifecycleReplacementName(event.currentTarget.value)}
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        placeholder="Core Agent v2"
                        required
                      />
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 text-xs font-medium">
                        Actor ID
                        <input
                          value={lifecycleActorId}
                          onChange={(event) => setLifecycleActorId(event.currentTarget.value)}
                          className="h-9 rounded-md border bg-background px-3 text-sm"
                          placeholder="owner-1"
                          required
                        />
                      </label>
                      <label className="grid gap-1 text-xs font-medium">
                        Activate replacement
                        <input
                          type="checkbox"
                          checked={lifecycleReplacementActivate}
                          onChange={(event) => setLifecycleReplacementActivate(event.currentTarget.checked)}
                          className="size-4 rounded border bg-background"
                        />
                      </label>
                    </div>
                    <label className="grid gap-1 text-xs font-medium">
                      Reason
                      <input
                        value={lifecycleReplacementReason}
                        onChange={(event) => setLifecycleReplacementReason(event.currentTarget.value)}
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        placeholder="replace drained instance"
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Replacement bundle JSON
                      <textarea
                        value={lifecycleReplacementBundle}
                        onChange={(event) => setLifecycleReplacementBundle(event.currentTarget.value)}
                        className="min-h-20 rounded-md border bg-background px-3 py-2 font-mono text-xs"
                        placeholder='{"cursor":18,"handover":"complete"}'
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" size="sm" disabled={busy === 'agent-lifecycle-replace'}>
                        {busy === 'agent-lifecycle-replace' ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
                        Replace subject
                      </Button>
                    </div>
                  </form>
                </div>
              </div>

              <div className="grid gap-3 xl:grid-cols-2">
                <div className="rounded-xl border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Recent subjects</div>
                      <div className="mt-1 text-xs text-muted-foreground">The latest subjects stay clickable so the operator can load them into the action forms.</div>
                    </div>
                    <div className="rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {agentLifecycleSummary?.totals.byType.definition ?? 0} defs
                    </div>
                  </div>
                  <div className="mt-2 grid gap-2">
                    {recentLifecycleSubjects.length ? (
                      recentLifecycleSubjects.map((subject) => (
                        <div key={subject.id} className="rounded-xl border bg-background p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium">{subject.name}</div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                {subject.subjectType} · {subject.status} · v{subject.currentVersion}
                              </div>
                            </div>
                            <Button type="button" size="sm" variant="outline" onClick={() => loadLifecycleSubjectIntoForm(subject)}>
                              Load
                            </Button>
                          </div>
                          <div className="mt-2 text-xs leading-5 text-muted-foreground">
                            owner: {subject.ownerId}
                            {subject.parentId ? ` · parent: ${subject.parentId}` : ''}
                          </div>
                          <div className="mt-1 text-[11px] leading-5 text-muted-foreground">
                            {subject.description || 'No description'}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy === `agent-lifecycle-${subject.id}-active`}
                              onClick={() =>
                                void quickTransitionLifecycleSubject(
                                  subject,
                                  'active',
                                  'publish to active',
                                  { releaseChannel: 'stable', releaseAction: 'publish' },
                                )
                              }
                            >
                              Publish
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy === `agent-lifecycle-${subject.id}-active`}
                              onClick={() =>
                                void quickTransitionLifecycleSubject(
                                  subject,
                                  'active',
                                  'send canary release',
                                  { releaseChannel: 'canary', releaseAction: 'canary' },
                                )
                              }
                            >
                              Canary
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy === `agent-lifecycle-${subject.id}-retired`}
                              onClick={() =>
                                void quickTransitionLifecycleSubject(
                                  subject,
                                  'retired',
                                  'deprecate subject',
                                  { releaseAction: 'deprecate' },
                                )
                              }
                            >
                              Deprecate
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={!subject.parentId}
                              onClick={() => void rollbackLifecycleSubject(subject)}
                            >
                              Rollback
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <EmptyState>暂无生命周期 subject。</EmptyState>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Recent events</div>
                      <div className="mt-1 text-xs text-muted-foreground">Each creation / transition / replacement writes an append-only event record.</div>
                    </div>
                    <div className="rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {agentLifecycleSummary?.totals.byStatus.terminated ?? 0} terminated
                    </div>
                  </div>
                  <div className="mt-2 grid gap-2">
                    {recentLifecycleEvents.length ? (
                      recentLifecycleEvents.map((event) => (
                        <div key={event.id} className="rounded-xl border bg-background p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium">{event.eventType}</div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                {event.subjectType} · {event.fromStatus ?? 'none'} → {event.toStatus}
                              </div>
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {new Date(event.createdAt).toLocaleString('zh-CN')}
                            </div>
                          </div>
                          <div className="mt-2 text-xs leading-5 text-muted-foreground">
                            actor: {event.actorId}
                            {event.reason ? ` · ${event.reason}` : ''}
                          </div>
                          <div className="mt-1 text-[11px] leading-5 text-muted-foreground">
                            subject: {event.subjectId}
                          </div>
                        </div>
                      ))
                    ) : (
                      <EmptyState>暂无生命周期事件。</EmptyState>
                    )}
                  </div>
                </div>
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                Agent Studio 以生命周期 subject 为主轴：definition 管策略，version 管发布，instance 管运行，team 管协作边界；replace 记录接班和退场证据。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<Boxes className="size-4 text-muted-foreground" />}
            title="Team Template / Golden Path"
            description="Pick a verified template and instantiate a team lifecycle subject with an explicit outcome contract."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <Kpi label="Templates" value={teamTemplates.length} />
                <Kpi label="Selected" value={teamTemplateId ? 1 : 0} />
                <Kpi label="Members" value={teamTemplates.find((template) => template.id === teamTemplateId)?.recommendedAgentIds.length ?? 0} />
              </div>
              <form onSubmit={(event) => void instantiateTeamTemplate(event)} className="grid gap-2 rounded-xl border bg-card p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-medium">
                    Template
                    <select
                      value={teamTemplateId}
                      onChange={(event) => {
                        const template = teamTemplates.find((item) => item.id === event.currentTarget.value)
                        if (template) applyTeamTemplate(template)
                      }}
                      className="h-9 rounded-md border bg-background px-2 text-sm font-normal"
                    >
                      {teamTemplates.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-xs font-medium">
                    Team name
                    <input
                      value={teamTemplateName}
                      onChange={(event) => setTeamTemplateName(event.currentTarget.value)}
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                      required
                    />
                  </label>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-medium">
                    Owner ID
                    <input
                      value={teamTemplateOwnerId}
                      onChange={(event) => setTeamTemplateOwnerId(event.currentTarget.value)}
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-medium">
                    Parent ID
                    <input
                      value={teamTemplateParentId}
                      onChange={(event) => setTeamTemplateParentId(event.currentTarget.value)}
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                      placeholder="optional parent"
                    />
                  </label>
                </div>
                <label className="grid gap-1 text-xs font-medium">
                  Description
                  <textarea
                    value={teamTemplateDescription}
                    onChange={(event) => setTeamTemplateDescription(event.currentTarget.value)}
                    className="min-h-20 rounded-md border bg-background px-3 py-2 text-sm"
                    required
                  />
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border bg-background p-3">
                    <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workflow stages</div>
                    <div className="mt-2 text-xs leading-5 text-muted-foreground">
                      {teamTemplates.find((template) => template.id === teamTemplateId)?.workflowStages.join(' → ') ?? 'n/a'}
                    </div>
                  </div>
                  <div className="rounded-xl border bg-background p-3">
                    <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Outcome contract</div>
                    <div className="mt-2 text-xs leading-5 text-muted-foreground">
                      {teamTemplates.find((template) => template.id === teamTemplateId)?.outcomeContract ?? 'n/a'}
                    </div>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border bg-background p-3">
                    <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Readiness requirement</div>
                    <div className="mt-2 text-xs leading-5 text-muted-foreground">
                      {teamTemplates.find((template) => template.id === teamTemplateId)?.readinessRequirement ?? 'n/a'}
                    </div>
                  </div>
                  <div className="rounded-xl border bg-background p-3">
                    <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Recommended agents</div>
                    <div className="mt-2 text-xs leading-5 text-muted-foreground">
                      {teamTemplates.find((template) => template.id === teamTemplateId)?.recommendedAgentIds.join(', ') ?? 'n/a'}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={busy === 'team-template-instantiate'}>
                    {busy === 'team-template-instantiate' ? <Loader2 className="size-3.5 animate-spin" /> : <Boxes className="size-3.5" />}
                    Instantiate team
                  </Button>
                </div>
              </form>
              <div className="grid gap-2">
                {teamTemplates.length ? (
                  teamTemplates.map((template) => (
                    <div key={template.id} className="rounded-xl border bg-card p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{template.name}</div>
                          <div className="mt-1 text-xs text-muted-foreground">{template.description}</div>
                        </div>
                        <Button type="button" size="sm" variant="outline" onClick={() => applyTeamTemplate(template)}>
                          Select
                        </Button>
                      </div>
                      <div className="mt-2 text-[11px] text-muted-foreground">
                        stages: {template.workflowStages.join(' → ')}
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState>暂无团队模板。</EmptyState>
                )}
              </div>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                Golden Path 不是单个 Agent，而是一个可实例化的团队模板；实例化后会写入 `team` 生命周期 subject，并保留模板和成员证据。
              </div>
            </div>
          </Panel>

          <Panel
            icon={<FolderKanban className="size-4 text-muted-foreground" />}
            title="Project selector"
            description="Choose the PAAC project this control page will operate on."
          >
            <div className="grid gap-3 rounded-2xl border bg-background p-4">
              <label className="grid gap-1 text-xs font-medium">
                Active project
                <select
                  value={activeProjectId}
                  onChange={(event) => setActiveProjectId(event.currentTarget.value)}
                  className="h-9 rounded-md border bg-background px-2 text-sm font-normal"
                >
                  <option value="">Select a project</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="rounded-xl border bg-card px-3 py-2 text-xs text-muted-foreground">
                {activeProject ? activeProject.goal : 'No project selected'}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void runAcceptance()} disabled={busy?.startsWith('acceptance-')}>
                  {busy?.startsWith('acceptance-') ? <Loader2 className="size-3.5 animate-spin" /> : <ClipboardCheck className="size-3.5" />}
                  Run acceptance
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => void runDossier()} disabled={busy?.startsWith('dossier-')}>
                  {busy?.startsWith('dossier-') ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  Run dossier
                </Button>
                <Button type="button" size="sm" variant="default" onClick={() => void runRelease()} disabled={busy?.startsWith('release-')}>
                  {busy?.startsWith('release-') ? <Loader2 className="size-3.5 animate-spin" /> : <Boxes className="size-3.5" />}
                  Run release
                </Button>
              </div>
            </div>
          </Panel>
        </section>

        <section className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
          <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="PAAC-GAP-001..011" description="Compact operating map for the current stage.">
            <div className="grid gap-2">
              {[
                ['PAAC-GAP-001', '差异总账', 'done'],
                ['PAAC-GAP-002', '完成定义与边界锁定', 'done'],
                ['PAAC-GAP-003', 'RACI / CODEOWNERS / 责任域', 'done'],
                ['PAAC-GAP-004', 'Enterprise Acceptance Automation', 'done'],
                ['PAAC-GAP-005', '第一条 Enterprise Vertical Slice', 'done'],
                ['PAAC-GAP-006', '迁移 / 备份 / 恢复 / 升级验收', 'done'],
                ['PAAC-GAP-007', 'Customer Handover / Support Pack', 'done'],
                ['PAAC-GAP-008', 'runtime/provider catalog', 'done'],
                ['PAAC-GAP-009', '安全 / 隔离 / 可观测性 / 供应链', 'done'],
                ['PAAC-GAP-010', 'PAAC-157..166 runtime 扩展 PR', 'done'],
                ['PAAC-GAP-011', 'V6.1 冻结与收口', 'done'],
              ].map(([id, title, state]) => (
                <div key={id} className="flex items-center justify-between rounded-xl border bg-background px-3 py-3">
                  <div>
                    <div className="text-sm font-medium">{id} · {title}</div>
                    <div className="text-xs text-muted-foreground">status: {state}</div>
                  </div>
                  <code className="text-xs text-muted-foreground">docs/paac-gap-registry.md</code>
                </div>
              ))}
            </div>
          </Panel>

          <Panel icon={<Download className="size-4 text-muted-foreground" />} title="Document entrypoints" description="Use the two primary manuals first, then open the supporting references only when needed.">
            <div className="grid gap-2 sm:grid-cols-2">
              <Link
                href="/docs/paac-progress-home.md"
                className="group rounded-xl border bg-background p-4 transition hover:border-primary/30 hover:bg-primary/5"
              >
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Primary manual</div>
                <div className="mt-2 text-base font-semibold text-foreground">PAAC 推进首页</div>
                <div className="mt-1 text-sm leading-6 text-muted-foreground">
                  用来找主入口、操作顺序和当前收口状态。
                </div>
                <div className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary">
                  Open manual
                  <ArrowLeft className="size-3.5 rotate-180 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
              <Link
                href="/docs/paac-gap-registry.md"
                className="group rounded-xl border bg-background p-4 transition hover:border-primary/30 hover:bg-primary/5"
              >
                <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Primary ledger</div>
                <div className="mt-2 text-base font-semibold text-foreground">PAAC Gap Registry</div>
                <div className="mt-1 text-sm leading-6 text-muted-foreground">
                  用来确认 `PAAC-GAP-001..011` 的状态、依赖和下一步。
                </div>
                <div className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary">
                  Open ledger
                  <ArrowLeft className="size-3.5 rotate-180 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DOC_LINKS.filter((doc) => doc.path !== 'docs/paac-progress-home.md' && doc.path !== 'docs/paac-gap-registry.md').map((doc) => (
                <div key={doc.path} className="rounded-xl border bg-background px-3 py-3">
                  <div className="text-sm font-medium">{doc.label}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{doc.note}</div>
                  <code className="mt-2 block text-[11px] text-muted-foreground">{doc.path}</code>
                </div>
              ))}
            </div>
            {providers.length > 0 ? (
              <div className="mt-3 rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Runtime providers</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {providers.map((provider) => (
                    <span key={provider.adapterName} className="rounded-full border px-2 py-1 text-xs text-muted-foreground">
                      {provider.title} · {provider.profile}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">LangGraph adapter</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Contract ready"
                    value={langGraphAdapterSummary?.contractReady ? 1 : 0}
                    sublabel={langGraphAdapterSummary?.contractReady ? 'docs and spec present' : 'contract incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={langGraphAdapterSummary?.wiringReady ? 1 : 0}
                    sublabel={langGraphAdapterSummary?.wiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {langGraphAdapterSummary?.current ?? 'LangGraph adapter summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Adapter controls</div>
                <div className="mt-2 grid gap-2">
                  {langGraphAdapterSummary?.controls.length ? (
                    langGraphAdapterSummary.controls.map((control) => (
                      <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {control}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 LangGraph 控制项。</EmptyState>
                  )}
                </div>
                <div className="mt-3">
                  <Link
                    href="/api/paac/langgraph-adapter"
                    className="inline-flex w-full items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open LangGraph JSON
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">OpenAI Agents SDK adapter</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Contract ready"
                    value={openAIAgentsSdkAdapterSummary?.contractReady ? 1 : 0}
                    sublabel={openAIAgentsSdkAdapterSummary?.contractReady ? 'docs and spec present' : 'contract incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={openAIAgentsSdkAdapterSummary?.wiringReady ? 1 : 0}
                    sublabel={openAIAgentsSdkAdapterSummary?.wiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {openAIAgentsSdkAdapterSummary?.current ?? 'OpenAI Agents SDK adapter summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">OpenAI controls</div>
                <div className="mt-2 grid gap-2">
                  {openAIAgentsSdkAdapterSummary?.controls.length ? (
                    openAIAgentsSdkAdapterSummary.controls.map((control) => (
                      <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {control}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 OpenAI Agents SDK 控制项。</EmptyState>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/openai-agents-sdk-adapter"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open OpenAI JSON
                  </Link>
                  <Link
                    href="/docs/paac-openai-agents-sdk-adapter.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open OpenAI boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">A2A runtime gateway</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Gateway contract"
                    value={a2ARuntimeGatewaySummary?.gatewayContractReady ? 1 : 0}
                    sublabel={a2ARuntimeGatewaySummary?.gatewayContractReady ? 'docs and spec present' : 'contract incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={a2ARuntimeGatewaySummary?.gatewayWiringReady ? 1 : 0}
                    sublabel={a2ARuntimeGatewaySummary?.gatewayWiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {a2ARuntimeGatewaySummary?.current ?? 'A2A runtime gateway summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">A2A controls</div>
                <div className="mt-2 grid gap-2">
                  {a2ARuntimeGatewaySummary?.controls.length ? (
                    a2ARuntimeGatewaySummary.controls.map((control) => (
                      <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {control}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 A2A 控制项。</EmptyState>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/a2a-runtime-gateway"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open A2A JSON
                  </Link>
                  <Link
                    href="/docs/paac-a2a-runtime-gateway.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open A2A boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">CrewAI contract spike</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Contract ready"
                    value={crewaiContractSpikeSummary?.crewAIContractReady ? 1 : 0}
                    sublabel={crewaiContractSpikeSummary?.crewAIContractReady ? 'docs and spec present' : 'contract incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={crewaiContractSpikeSummary?.crewAIWiringReady ? 1 : 0}
                    sublabel={crewaiContractSpikeSummary?.crewAIWiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {crewaiContractSpikeSummary?.current ?? 'CrewAI contract spike summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">CrewAI controls</div>
                <div className="mt-2 grid gap-2">
                  {crewaiContractSpikeSummary?.controls.length ? (
                    crewaiContractSpikeSummary.controls.map((control) => (
                      <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {control}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 CrewAI 控制项。</EmptyState>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/crewai-contract-spike"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open CrewAI JSON
                  </Link>
                  <Link
                    href="/docs/paac-crewai-contract-spike.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open CrewAI boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">AgentScope contract spike</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Contract ready"
                    value={agentScopeContractSpikeSummary?.agentScopeContractReady ? 1 : 0}
                    sublabel={agentScopeContractSpikeSummary?.agentScopeContractReady ? 'docs and spec present' : 'contract incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={agentScopeContractSpikeSummary?.agentScopeWiringReady ? 1 : 0}
                    sublabel={agentScopeContractSpikeSummary?.agentScopeWiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {agentScopeContractSpikeSummary?.current ?? 'AgentScope contract spike summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">AgentScope controls</div>
                <div className="mt-2 grid gap-2">
                  {agentScopeContractSpikeSummary?.controls.length ? (
                    agentScopeContractSpikeSummary.controls.map((control) => (
                      <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {control}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 AgentScope 控制项。</EmptyState>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/agentscope-contract-spike"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open AgentScope JSON
                  </Link>
                  <Link
                    href="/docs/paac-agentscope-contract-spike.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open AgentScope boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">MetaGPT team template</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Template ready"
                    value={metaGPTTeamTemplateSummary?.metaGPTTemplateReady ? 1 : 0}
                    sublabel={metaGPTTeamTemplateSummary?.metaGPTTemplateReady ? 'docs and spec present' : 'template incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={metaGPTTeamTemplateSummary?.metaGPTWiringReady ? 1 : 0}
                    sublabel={metaGPTTeamTemplateSummary?.metaGPTWiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {metaGPTTeamTemplateSummary?.current ?? 'MetaGPT team template summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">MetaGPT controls</div>
                <div className="mt-2 grid gap-2">
                  {metaGPTTeamTemplateSummary?.controls.length ? (
                    metaGPTTeamTemplateSummary.controls.map((control) => (
                      <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {control}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 MetaGPT 控制项。</EmptyState>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/metagpt-team-template"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open MetaGPT JSON
                  </Link>
                  <Link
                    href="/docs/paac-metagpt-team-template.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open MetaGPT boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Dify/Flowise provider adapter</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Provider contract"
                    value={difyFlowiseProviderAdapterSummary?.providerContractReady ? 1 : 0}
                    sublabel={difyFlowiseProviderAdapterSummary?.providerContractReady ? 'docs present' : 'contract incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={difyFlowiseProviderAdapterSummary?.wiringReady ? 1 : 0}
                    sublabel={difyFlowiseProviderAdapterSummary?.wiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {difyFlowiseProviderAdapterSummary?.current ?? 'Dify / Flowise provider summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Dify/Flowise controls</div>
                <div className="mt-2 grid gap-2">
                  {difyFlowiseProviderAdapterSummary?.controls.length ? (
                    difyFlowiseProviderAdapterSummary.controls.map((control) => (
                      <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {control}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 Dify/Flowise 控制项。</EmptyState>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/dify-flowise-provider-adapter"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open Dify/Flowise JSON
                  </Link>
                  <Link
                    href="/docs/paac-dify-flowise-provider-adapter.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open Dify/Flowise boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">LlamaIndex retrieval adapter</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Retrieval contract"
                    value={llamaIndexRetrievalAdapterSummary?.retrievalContractReady ? 1 : 0}
                    sublabel={llamaIndexRetrievalAdapterSummary?.retrievalContractReady ? 'docs present' : 'contract incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={llamaIndexRetrievalAdapterSummary?.wiringReady ? 1 : 0}
                    sublabel={llamaIndexRetrievalAdapterSummary?.wiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {llamaIndexRetrievalAdapterSummary?.current ?? 'LlamaIndex retrieval summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">LlamaIndex controls</div>
                <div className="mt-2 grid gap-2">
                  {llamaIndexRetrievalAdapterSummary?.controls.length ? (
                    llamaIndexRetrievalAdapterSummary.controls.map((control) => (
                      <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {control}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 LlamaIndex 控制项。</EmptyState>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/llamaindex-retrieval-adapter"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open LlamaIndex JSON
                  </Link>
                  <Link
                    href="/docs/paac-llamaindex-retrieval-adapter.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open LlamaIndex boundary
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-3">
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Runtime port</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Catalog"
                    value={agentRuntimePortSummary?.runtimeCatalogReady ? 1 : 0}
                    sublabel={agentRuntimePortSummary?.runtimeCatalogReady ? 'ready' : 'missing'}
                  />
                  <StatBlock
                    label="Adapters"
                    value={agentRuntimePortSummary?.adapterExpansionReady ? 1 : 0}
                    sublabel={agentRuntimePortSummary?.adapterExpansionReady ? 'ready' : 'future expansion'}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {agentRuntimePortSummary?.current ?? 'Agent runtime port summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/agent-runtime-port-summary"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open runtime summary
                  </Link>
                  <Link
                    href="/docs/paac-agent-runtime-port.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open runtime boundary
                  </Link>
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Runtime benchmark</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Catalog entries"
                    value={runtimeBenchmarkFinalBomSummary?.runtimeCatalogCount ?? 0}
                    sublabel="runtime provider catalog"
                  />
                  <StatBlock
                    label="Contract coverage"
                    value={runtimeBenchmarkFinalBomSummary?.contractCoverageCount ?? 0}
                    sublabel="PAAC-157..165"
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {runtimeBenchmarkFinalBomSummary?.current ?? 'Runtime benchmark summary unavailable'}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Global admission</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Scheduler"
                    value={globalAdmissionSummary?.summary.schedulerState === 'skewed' ? 0 : globalAdmissionSummary?.summary.schedulerState === 'saturated' ? 1 : globalAdmissionSummary?.summary.schedulerState === 'balanced' ? 2 : 3}
                    sublabel={globalAdmissionSummary?.summary.schedulerState ?? 'summary unavailable'}
                  />
                  <StatBlock
                    label="Active projects"
                    value={globalAdmissionSummary?.summary.activeProjects ?? 0}
                    sublabel={`${globalAdmissionSummary?.summary.queued ?? 0} queued / ${globalAdmissionSummary?.summary.admitted ?? 0} admitted`}
                  />
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Fairness skew"
                    value={globalAdmissionSummary?.summary.fairnessSkew ?? 0}
                    sublabel={`min ${globalAdmissionSummary?.summary.minActivePerProject ?? 0} / max ${globalAdmissionSummary?.summary.maxActivePerProject ?? 0}`}
                  />
                  <StatBlock
                    label="Requests"
                    value={globalAdmissionSummary?.summary.total ?? 0}
                    sublabel={`${globalAdmissionSummary?.summary.released ?? 0} released / ${globalAdmissionSummary?.summary.denied ?? 0} denied`}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {globalAdmissionSummary?.summary.schedulerState
                    ? `${globalAdmissionSummary.summary.schedulerState}: ${globalAdmissionSummary.summary.fairnessSkew} skew`
                    : 'Global admission summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2">
                  {globalAdmissionSummary?.requests.slice(0, 4).length ? (
                    globalAdmissionSummary.requests.slice(0, 4).map((request) => (
                      <div key={request.id} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        <div className="font-medium text-foreground">{request.scopeType}:{request.scopeKey}</div>
                        <div className="mt-1">{request.status} · {request.priority} · {request.resourceClass}</div>
                        <div className="mt-1">project {request.projectId} · requester {request.requesterId}</div>
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无全局调度请求。</EmptyState>
                  )}
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Final BOM</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Ready"
                    value={runtimeBenchmarkFinalBomSummary?.finalBomReady ? 1 : 0}
                    sublabel={runtimeBenchmarkFinalBomSummary?.finalBomReady ? 'directory ready' : 'directory incomplete'}
                  />
                  <StatBlock
                    label="Wiring"
                    value={runtimeBenchmarkFinalBomSummary?.benchmarkWiringReady ? 1 : 0}
                    sublabel={runtimeBenchmarkFinalBomSummary?.benchmarkWiringReady ? 'wired' : 'pending'}
                  />
                </div>
                <div className="mt-3">
                  <Link
                    href="/api/paac/runtime-benchmark-final-bom"
                    className="inline-flex w-full items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open benchmark JSON
                  </Link>
                </div>
              </div>
              <div className="rounded-xl border bg-background p-3">
                <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Long-horizon ops</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Ready to stop"
                    value={longHorizonOpsSummary?.readyToStop ? 1 : 0}
                    sublabel={longHorizonOpsSummary?.readyToStop ? 'stop gate satisfied' : 'cleanup needed'}
                  />
                  <StatBlock
                    label="Cleanup targets"
                    value={longHorizonOpsSummary?.cleanupTargets.length ?? 0}
                    sublabel={longHorizonOpsSummary?.stopState ?? 'summary unavailable'}
                  />
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <StatBlock
                    label="Active runs"
                    value={longHorizonOpsSummary?.activeRuns ?? 0}
                    sublabel={`${longHorizonOpsSummary?.activeWorkflows ?? 0} workflows`}
                  />
                  <StatBlock
                    label="Blockers"
                    value={longHorizonOpsSummary?.blockers.length ?? 0}
                    sublabel={`${longHorizonOpsSummary?.pendingHandoffs ?? 0} handoffs / ${longHorizonOpsSummary?.recoverableSideEffects ?? 0} side effects`}
                  />
                </div>
                <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {longHorizonOpsSummary?.stopState
                    ? `${longHorizonOpsSummary.stopState}: ${longHorizonOpsSummary.blockers[0] ?? 'no blockers'}`
                    : 'Long-horizon ops summary unavailable'}
                </div>
                <div className="mt-3 grid gap-2">
                  {longHorizonOpsSummary?.blockers.length ? (
                    longHorizonOpsSummary.blockers.map((blocker) => (
                      <div key={blocker} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                        {blocker}
                      </div>
                    ))
                  ) : (
                    <EmptyState>暂无 long-horizon blockers。</EmptyState>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/api/paac/long-horizon-ops"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open stop summary
                  </Link>
                  <Link
                    href="/docs/runbooks/paac-long-horizon-ops.md"
                    className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Open stop runbook
                  </Link>
                </div>
              </div>
            </div>
          </Panel>
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <Panel icon={<ClipboardCheck className="size-4 text-muted-foreground" />} title="Run output" description="Keep the latest acceptance and dossier evidence visible.">
            <div className="grid gap-3">
              <ResultCard title="Release run" run={releaseRun} />
              <ResultCard title="Enterprise acceptance" run={acceptanceRun} />
              <ResultCard title="Delivery dossier" run={dossierRun} />
            </div>
          </Panel>

          <Panel icon={<Boxes className="size-4 text-muted-foreground" />} title="Current baseline" description="Keep the manual and ledger in view before diving into details.">
            <div className="grid gap-2 sm:grid-cols-2">
              <TinyLink label="Diff ledger" path="docs/paac-diff-ledger.md" />
              <TinyLink label="Control evidence" path="docs/paac-control-evidence.md" />
              <TinyLink label="Audit trace cost" path="docs/paac-audit-trace-cost.md" />
              <TinyLink label="Local compose" path="docs/paac-compose-gate.md" />
              <TinyLink label="Boundary lock" path="docs/paac-boundary-lock.md" />
              <TinyLink label="Component exit docs" path="docs/paac-component-exit-docs.md" />
              <TinyLink label="Support pack" path="docs/paac-support-pack.md" />
              <TinyLink label="Freeze baseline" path="docs/paac-freeze-baseline.md" />
              <TinyLink label="Security suite" path="docs/paac-security-test-suite.md" />
              <TinyLink label="OpenFGA / OPA boundary" path="docs/paac-openfga-opa.md" />
              <TinyLink label="OpenFGA / OPA gate" path="docs/paac-openfga-opa-gate.md" />
              <TinyLink label="OpenFGA / OPA evidence" path="docs/paac-openfga-opa-evidence.md" />
              <TinyLink label="OpenFGA / OPA policy inputs" path="docs/paac-openfga-opa-policy-inputs.md" />
              <TinyLink label="OpenFGA / OPA inputs gate" path="docs/paac-openfga-opa-policy-inputs-gate.md" />
              <TinyLink label="OpenFGA / OPA inputs evidence" path="docs/paac-openfga-opa-policy-inputs-evidence.md" />
              <TinyLink label="APISIX / Svix boundary" path="docs/paac-apisix-svix.md" />
              <TinyLink label="APISIX / Svix operator" path="docs/paac-apisix-svix-operator.md" />
              <TinyLink label="APISIX / Svix gate" path="docs/paac-apisix-svix-gate.md" />
              <TinyLink label="APISIX / Svix evidence" path="docs/paac-apisix-svix-evidence.md" />
              <TinyLink label="Supply chain evidence" path="docs/paac-supply-chain-evidence.md" />
              <TinyLink label="Supply chain operator" path="docs/paac-supply-chain-operator.md" />
              <TinyLink label="Supply chain provenance slot" path="docs/paac-supply-chain-provenance-slot.md" />
              <TinyLink label="Supply chain provenance gate" path="docs/paac-supply-chain-provenance-slot-gate.md" />
              <TinyLink label="Supply chain provenance evidence" path="docs/paac-supply-chain-provenance-slot-evidence.md" />
              <TinyLink label="CloudNativePG / Valkey boundary" path="docs/paac-cloudnativepg-valkey.md" />
              <TinyLink label="CloudNativePG / Valkey operator" path="docs/paac-cloudnativepg-valkey-operator.md" />
              <TinyLink label="CloudNativePG / Valkey gate" path="docs/paac-cloudnativepg-valkey-gate.md" />
              <TinyLink label="CloudNativePG / Valkey evidence" path="docs/paac-cloudnativepg-valkey-evidence.md" />
              <TinyLink label="Keycloak / Ory Polis boundary" path="docs/paac-keycloak-ory-polis.md" />
              <TinyLink label="Keycloak / Ory Polis operator" path="docs/paac-keycloak-ory-polis-operator.md" />
              <TinyLink label="Keycloak / Ory Polis gate" path="docs/paac-keycloak-ory-polis-gate.md" />
              <TinyLink label="Keycloak / Ory Polis evidence" path="docs/paac-keycloak-ory-polis-evidence.md" />
              <TinyLink label="OpenBao / ESO boundary" path="docs/paac-openbao-eso.md" />
              <TinyLink label="OpenBao / ESO operator" path="docs/paac-openbao-eso-operator.md" />
              <TinyLink label="OpenBao / ESO gate" path="docs/paac-openbao-eso-gate.md" />
              <TinyLink label="OpenBao / ESO evidence" path="docs/paac-openbao-eso-evidence.md" />
              <TinyLink label="SPIRE operator" path="docs/paac-spire-operator.md" />
              <TinyLink label="SPIRE boundary" path="docs/paac-spire.md" />
              <TinyLink label="SPIRE gate" path="docs/paac-spire-gate.md" />
              <TinyLink label="SPIRE evidence" path="docs/paac-spire-evidence.md" />
              <TinyLink label="E3 staging acceptance" path="docs/runbooks/paac-e3-staging-acceptance.md" />
              <TinyLink label="E3 staging checklist" path="docs/runbooks/paac-e3-staging-checklist.md" />
              <TinyLink label="V6.0 release note" path="docs/paac-v6.0-baseline-release.md" />
              <TinyLink label="Helm chart boundary" path="docs/paac-helm-chart.md" />
              <TinyLink label="Helm chart operator" path="docs/paac-helm-chart-operator.md" />
              <TinyLink label="Helm chart gate" path="docs/paac-helm-chart-gate.md" />
              <TinyLink label="GitOps boundary" path="docs/paac-gitops-rollouts.md" />
              <TinyLink label="GitOps operator" path="docs/paac-gitops-rollouts-operator.md" />
              <TinyLink label="GitOps gate" path="docs/paac-gitops-rollouts-gate.md" />
              <TinyLink label="GitOps evidence" path="docs/paac-gitops-rollouts-evidence.md" />
              <TinyLink label="Tenant context" path="docs/paac-tenant-context.md" />
              <TinyLink label="Tenant isolation" path="docs/paac-tenant-isolation-suite.md" />
              <TinyLink label="Agent release run" path="docs/paac-agent-release-run.md" />
              <TinyLink label="Agent Runtime Port" path="docs/paac-agent-runtime-port.md" />
              <TinyLink label="Agent Runtime Port operator" path="docs/paac-agent-runtime-port-operator.md" />
              <TinyLink label="Agent Runtime Gate" path="docs/paac-agent-runtime-port-gate.md" />
              <TinyLink label="Agent Runtime Evidence" path="docs/paac-agent-runtime-port-evidence.md" />
              <TinyLink label="LangGraph adapter" path="docs/paac-langgraph-adapter.md" />
              <TinyLink label="LangGraph adapter operator" path="docs/paac-langgraph-adapter-operator.md" />
              <TinyLink label="LangGraph gate" path="docs/paac-langgraph-adapter-gate.md" />
              <TinyLink label="LangGraph evidence" path="docs/paac-langgraph-adapter-evidence.md" />
              <TinyLink label="OpenAI Agents SDK adapter" path="docs/paac-openai-agents-sdk-adapter.md" />
              <TinyLink label="OpenAI Agents SDK operator" path="docs/paac-openai-agents-sdk-adapter-operator.md" />
              <TinyLink label="OpenAI Agents SDK gate" path="docs/paac-openai-agents-sdk-adapter-gate.md" />
              <TinyLink label="OpenAI Agents SDK evidence" path="docs/paac-openai-agents-sdk-adapter-evidence.md" />
              <TinyLink label="A2A runtime gateway" path="docs/paac-a2a-runtime-gateway.md" />
              <TinyLink label="A2A runtime gateway operator" path="docs/paac-a2a-runtime-gateway-operator.md" />
              <TinyLink label="A2A gateway gate" path="docs/paac-a2a-runtime-gateway-gate.md" />
              <TinyLink label="A2A gateway evidence" path="docs/paac-a2a-runtime-gateway-evidence.md" />
              <TinyLink label="CrewAI contract spike" path="docs/paac-crewai-contract-spike.md" />
              <TinyLink label="CrewAI contract spike operator" path="docs/paac-crewai-contract-spike-operator.md" />
              <TinyLink label="CrewAI gate" path="docs/paac-crewai-contract-spike-gate.md" />
              <TinyLink label="CrewAI evidence" path="docs/paac-crewai-contract-spike-evidence.md" />
              <TinyLink label="AgentScope contract spike" path="docs/paac-agentscope-contract-spike.md" />
              <TinyLink label="AgentScope contract spike operator" path="docs/paac-agentscope-contract-spike-operator.md" />
              <TinyLink label="AgentScope gate" path="docs/paac-agentscope-contract-spike-gate.md" />
              <TinyLink label="AgentScope evidence" path="docs/paac-agentscope-contract-spike-evidence.md" />
              <TinyLink label="MetaGPT team template" path="docs/paac-metagpt-team-template.md" />
              <TinyLink label="MetaGPT team template operator" path="docs/paac-metagpt-team-template-operator.md" />
              <TinyLink label="MetaGPT gate" path="docs/paac-metagpt-team-template-gate.md" />
              <TinyLink label="MetaGPT evidence" path="docs/paac-metagpt-team-template-evidence.md" />
              <TinyLink label="Dify/Flowise provider adapter" path="docs/paac-dify-flowise-provider-adapter.md" />
              <TinyLink label="Dify/Flowise provider operator" path="docs/paac-dify-flowise-provider-adapter-operator.md" />
              <TinyLink label="Dify/Flowise gate" path="docs/paac-dify-flowise-provider-adapter-gate.md" />
              <TinyLink label="Dify/Flowise evidence" path="docs/paac-dify-flowise-provider-adapter-evidence.md" />
              <TinyLink label="LlamaIndex retrieval adapter" path="docs/paac-llamaindex-retrieval-adapter.md" />
              <TinyLink label="LlamaIndex retrieval operator" path="docs/paac-llamaindex-retrieval-adapter-operator.md" />
              <TinyLink label="LlamaIndex gate" path="docs/paac-llamaindex-retrieval-adapter-gate.md" />
              <TinyLink label="LlamaIndex evidence" path="docs/paac-llamaindex-retrieval-adapter-evidence.md" />
              <TinyLink label="Runtime benchmark / final BOM" path="docs/paac-runtime-benchmark-final-bom.md" />
              <TinyLink label="Runtime benchmark / final BOM operator" path="docs/paac-runtime-benchmark-final-bom-operator.md" />
              <TinyLink label="Runtime benchmark gate" path="docs/paac-runtime-benchmark-final-bom-gate.md" />
              <TinyLink label="Runtime benchmark evidence" path="docs/paac-runtime-benchmark-final-bom-evidence.md" />
            </div>
          </Panel>
        </section>
      </div>
    </main>
    </OpsFrame>
  )
}

function Panel({ icon, title, description, children }: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return (
    <section data-ops-surface className="space-y-3 rounded-2xl border bg-card/90 p-4 shadow-[0_1px_0_rgba(255,255,255,0.35)_inset] backdrop-blur">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-xl border bg-background/80 p-2 text-muted-foreground shadow-sm">{icon}</div>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function Banner({ tone, children }: { tone: 'error' | 'info'; children: React.ReactNode }) {
  const classes =
    tone === 'error'
      ? 'border-destructive/30 bg-destructive/5 text-destructive'
      : 'border-primary/30 bg-primary/5 text-foreground'
  return <div className={`surface-panel rounded-2xl px-4 py-3 text-sm ${classes}`}>{children}</div>
}

function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="surface-panel-soft flex items-center justify-between rounded-2xl px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="surface-panel-soft rounded-2xl px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
    </div>
  )
}

function StatBlock({ label, value, sublabel }: { label: string; value: number; sublabel: string }) {
  return (
    <div className="surface-panel-soft rounded-2xl px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">{sublabel}</div>
    </div>
  )
}

function TraceRow({ label, value, meta }: { label: string; value: string; meta: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border bg-background/80 px-3 py-2.5 text-sm shadow-sm">
      <div className="min-w-0">
        <div className="truncate font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{meta}</div>
      </div>
      <div className="shrink-0 text-xs text-muted-foreground">{value}</div>
    </div>
  )
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed px-3 py-3 text-xs text-muted-foreground">{children}</div>
}

function ToolSliceRow({
  title,
  meta,
  description,
  badge,
}: {
  title: string
  meta: string
  description: string
  badge: string
}) {
  return (
    <div className="rounded-2xl border bg-background/80 px-3 py-2.5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{title}</div>
          <div className="text-xs text-muted-foreground">{meta}</div>
        </div>
        <span className="shrink-0 rounded-full border bg-background px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {badge}
        </span>
      </div>
      <div className="mt-1 text-xs leading-5 text-muted-foreground">{description}</div>
    </div>
  )
}

function SloRow({ slo }: { slo: ObservabilitySloStatus }) {
  const badgeClass =
    slo.status === 'pass'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : slo.status === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : slo.status === 'fail'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-border bg-muted text-muted-foreground'
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{slo.title}</div>
          <div className="text-xs text-muted-foreground">{slo.current}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${badgeClass}`}>
          {slo.status}
        </span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">
      target: {slo.target}
      </div>
    </div>
  )
}

function SecurityCheckRow({ check }: { check: SecuritySuiteCheck }) {
  const badgeClass =
    check.status === 'pass'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : check.status === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : check.status === 'fail'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-border bg-muted text-muted-foreground'
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{check.title}</div>
          <div className="text-xs text-muted-foreground">{check.current}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${badgeClass}`}>
          {check.status}
        </span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">target: {check.target}</div>
    </div>
  )
}

function GateCheckRow({
  check,
}: {
  check: {
    title: string
    current: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    evidence: string[]
  }
}) {
  const badgeClass =
    check.status === 'pass'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : check.status === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : check.status === 'fail'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-border bg-muted text-muted-foreground'
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{check.title}</div>
          <div className="text-xs text-muted-foreground">{check.current}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${badgeClass}`}>
          {check.status}
        </span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">target: {check.target}</div>
    </div>
  )
}

function TenantContextRow({ check }: { check: TenantContextCheck }) {
  const badgeClass =
    check.status === 'pass'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : check.status === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : check.status === 'fail'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-border bg-muted text-muted-foreground'
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{check.title}</div>
          <div className="text-xs text-muted-foreground">{check.current}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${badgeClass}`}>
          {check.status}
        </span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">target: {check.target}</div>
    </div>
  )
}

function EvalGateRow({ check }: { check: AgentEvalGateCheck }) {
  const badgeClass =
    check.status === 'pass'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : check.status === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : check.status === 'fail'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-border bg-muted text-muted-foreground'
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{check.title}</div>
          <div className="text-xs text-muted-foreground">{check.current}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${badgeClass}`}>
          {check.status}
        </span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">target: {check.target}</div>
    </div>
  )
}

function CapacityMetricRow({ metric }: { metric: CapacityHarnessMetric }) {
  const badgeClass =
    metric.status === 'pass'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : metric.status === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : metric.status === 'fail'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-border bg-muted text-muted-foreground'
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{metric.title}</div>
          <div className="text-xs text-muted-foreground">{metric.current}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${badgeClass}`}>
          {metric.status}
        </span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">target: {metric.target}</div>
    </div>
  )
}

function ChaosCheckRow({ check }: { check: ChaosSuiteCheck }) {
  const badgeClass =
    check.status === 'pass'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : check.status === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : check.status === 'fail'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-border bg-muted text-muted-foreground'
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{check.title}</div>
          <div className="text-xs text-muted-foreground">{check.current}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${badgeClass}`}>
          {check.status}
        </span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">target: {check.target}</div>
    </div>
  )
}

function SupplyChainRow({
  name,
  version,
  source,
}: {
  name: string
  version: string
  source: 'dependencies' | 'devDependencies'
}) {
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="text-xs text-muted-foreground">{source}</div>
        </div>
        <span className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {version}
        </span>
      </div>
    </div>
  )
}

function ResultCard({ title, run }: { title: string; run: PaacAcceptanceRun | PaacDossierRun | PaacReleaseRun | null }) {
  return (
    <div className="rounded-md border bg-background px-3 py-2">
      <div className="text-sm font-medium">{title}</div>
      <div className="mt-1 text-xs text-muted-foreground">
        {run ? `${run.projectName} · ${run.passed ? 'passed' : 'blocked'}` : 'Not run'}
      </div>
      {run ? <div className="mt-1 text-xs text-muted-foreground">{run.summary}</div> : null}
    </div>
  )
}

function TinyLink({ label, path }: { label: string; path: string }) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2.5">
      <div className="text-sm text-muted-foreground">{label}</div>
      <code className="mt-1 block text-[11px] text-muted-foreground">{path}</code>
    </div>
  )
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  const payload = (await response.json().catch(() => ({}))) as T
  if (!response.ok) {
    const error = typeof payload === 'object' && payload && 'error' in payload ? String(payload.error) : response.statusText
    throw new Error(`${url}: ${error}`)
  }
  return payload
}

import { desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ArtifactRow, ArtifactProvenanceRow, DispatchTaskRow, ProjectApprovalRow, ProjectRow, ProjectTaskRow, TaskEventRow } from '@/db/schema'
import type { FederationPartnerSummary, FederationRole } from '@/server/v8/federation'
import { listFederationPartners } from '@/server/v8/federation'
import { getProjectRecoverySnapshot, listProjectRecoveryHistory, type ProjectRecoverySnapshot } from '@/server/project-recovery-service'

export type FederatedExecutionRole = FederationRole

export interface FederatedExecutionScope {
  organizationId: string
  role: FederatedExecutionRole
}

export interface FederatedExecutionQuery {
  query?: string
  executionId?: string
  approvalId?: string
  artifactId?: string
  evidenceId?: string
  status?: string
}

export interface FederatedExecutionPartnerContext {
  id: string
  name: string
  status: FederationPartnerSummary['status']
  trustLevel: FederationPartnerSummary['trustLevel']
  trustDecision: FederationPartnerSummary['trustDecision']
  credentialStatus: FederationPartnerSummary['credentialStatus']
  evidenceCount: number
  boundaryVersion: number | null
  sourceVersion: string | null
  updatedAt: number
}

export interface FederatedExecutionSummary {
  executions: number
  approvedExecutions: number
  blockedExecutions: number
  approvals: number
  artifacts: number
  evidence: number
  partners: number
}

export interface FederatedExecutionEntry {
  id: string
  kind: 'dispatch' | 'task'
  projectId: string
  projectName: string
  projectStatus: ProjectRow['status']
  conversationId: string | null
  taskId: string
  taskTitle: string
  taskStatus: ProjectTaskRow['status']
  executionStatus: DispatchTaskRow['currentState'] | ProjectTaskRow['status']
  approvalId: string | null
  approvalStatus: ProjectApprovalRow['status'] | 'UNDECLARED'
  providerOrganizationId: string
  providerPartnerLabel: string
  revocationStatus: string
  credentialBoundary?: string | null
  inputClassification?: string | null
  executionTimeWindow?: string | null
  partnerStatus?: string | null
  capabilityStatus?: string | null
  replayReference?: string | null
  artifactCount: number
  evidenceCount: number
  createdAt: number
  updatedAt: number
  summary: string
}

export interface FederatedApprovalEntry {
  id: string
  projectId: string
  projectName: string
  taskId: string | null
  taskTitle: string | null
  status: ProjectApprovalRow['status']
  riskLevel: ProjectApprovalRow['riskLevel']
  requestSummary: string
  providerOrganizationId: string
  providerPartnerLabel: string
  decisionReason: string | null
  resolvedBy: string | null
  createdAt: number
  resolvedAt: number | null
}

export interface FederatedArtifactEntry {
  id: string
  projectId: string
  projectName: string
  conversationId: string
  title: string
  type: string
  version: number
  parentArtifactId: string | null
  provenanceStatus: string
  sourceReference: string
  sourceKind: string
  returnStatus?: string | null
  acceptedAt?: number | null
  createdByAgentId: string
  createdAt: number
}

export interface FederatedEvidenceEntry {
  id: string
  kind: 'task_event' | 'artifact_provenance'
  projectId: string
  projectName: string
  executionId: string | null
  approvalId: string | null
  artifactId: string | null
  taskId: string | null
  runId: string | null
  actorType: string | null
  actorId: string | null
  sourceReference: string
  summary: string
  signatureStatus: string
  replayReference?: string | null
  anomalyStatus?: string | null
  createdAt: number
}

export interface FederatedExecutionSnapshot {
  scope: FederatedExecutionScope
  query: string
  summary: FederatedExecutionSummary
  partners: FederatedExecutionPartnerContext[]
  executions: FederatedExecutionEntry[]
  approvals: FederatedApprovalEntry[]
  artifacts: FederatedArtifactEntry[]
  evidence: FederatedEvidenceEntry[]
  selectedExecution: FederatedExecutionEntry | null
  selectedApproval: FederatedApprovalEntry | null
  selectedArtifact: FederatedArtifactEntry | null
  selectedEvidence: FederatedEvidenceEntry | null
  recovery: FederatedRecoveryEntry | null
  references: {
    partnerSources: string[]
    runtimeSources: string[]
    artifactSources: string[]
    evidenceSources: string[]
  }
}

export interface FederatedRecoveryEntry {
  id: string
  projectId: string
  projectName: string
  executionId: string
  generatedAt: number
  snapshot: ProjectRecoverySnapshot
  checkpointCount: number
  decisionCount: number
  checkpoints: Array<{
    id: string
    label: string
    summary: string | null
    createdBy: string
    createdAt: number
  }>
  decisions: Array<{
    id: string
    action: string
    status: string
    actorId: string
    reason: string | null
    createdAt: number
  }>
  replayReference: string | null
}

export async function getFederatedExecutionSnapshot(
  scope: FederatedExecutionScope,
  input: FederatedExecutionQuery = {},
): Promise<FederatedExecutionSnapshot> {
  const query = normalizeQuery(input.query)
  const projectionGeneratedAt = Date.now()

  const [projects, partnerList] = await Promise.all([
    db.query.projects.findMany({
      where: eq(schema.projects.ownerId, scope.organizationId),
      orderBy: [desc(schema.projects.updatedAt)],
      limit: 200,
    }),
    listFederationPartners(scope),
  ])

  const projectIds = projects.map((project) => project.id)
  const conversationIds = projects.map((project) => project.primaryConversationId).filter((value): value is string => Boolean(value))
  const taskRows = projectIds.length > 0
    ? await db.query.projectTasks.findMany({
        where: inArray(schema.projectTasks.projectId, projectIds),
        orderBy: [desc(schema.projectTasks.updatedAt)],
      })
    : []
  const approvalRows = projectIds.length > 0
    ? await db.query.projectApprovals.findMany({
        where: inArray(schema.projectApprovals.projectId, projectIds),
        orderBy: [desc(schema.projectApprovals.createdAt)],
      })
    : []
  const dispatchRows = conversationIds.length > 0
    ? await db.query.dispatchTasks.findMany({
        where: inArray(schema.dispatchTasks.conversationId, conversationIds),
        orderBy: [desc(schema.dispatchTasks.updatedAt)],
      })
    : []
  const artifactRows = conversationIds.length > 0
    ? await db.query.artifacts.findMany({
        where: inArray(schema.artifacts.conversationId, conversationIds),
        orderBy: [desc(schema.artifacts.createdAt)],
      })
    : []
  const artifactIds = artifactRows.map((artifact) => artifact.id)
  const provenanceRows = artifactIds.length > 0
    ? await db.query.artifactProvenance.findMany({
        where: inArray(schema.artifactProvenance.artifactId, artifactIds),
        orderBy: [desc(schema.artifactProvenance.createdAt)],
      })
    : []
  const dispatchRowIds = dispatchRows.map((row) => row.id)
  const eventRows = dispatchRowIds.length > 0
    ? await db.query.taskEvents.findMany({
        where: inArray(schema.taskEvents.dispatchTaskRowId, dispatchRowIds),
        orderBy: [desc(schema.taskEvents.createdAt)],
      })
    : []

  const projectById = new Map(projects.map((project) => [project.id, project]))
  const projectByConversationId = new Map(
    projects
      .filter((project): project is ProjectRow & { primaryConversationId: string } => Boolean(project.primaryConversationId))
      .map((project) => [project.primaryConversationId, project]),
  )
  const taskById = new Map(taskRows.map((task) => [task.id, task]))
  const approvalByProjectTask = new Map(approvalRows.map((approval) => [`${approval.projectId}:${approval.taskId ?? ''}`, approval]))
  const approvalById = new Map(approvalRows.map((approval) => [approval.id, approval]))
  const provenanceByArtifactId = new Map(provenanceRows.map((row) => [row.artifactId, row]))
  const eventsByTaskId = groupBy(eventRows, (row) => row.taskId)
  const artifactsByConversationId = groupBy(artifactRows, (artifact) => artifact.conversationId)

  const partners = partnerList.partners.map((partner) => mapPartnerContext(partner))

  const executionEntries = buildExecutionEntries({
    projects,
    projectById,
    projectByConversationId,
    taskRows,
    taskById,
    approvalByProjectTask,
    dispatchRows,
    artifactsByConversationId,
    provenanceByArtifactId,
    eventsByTaskId,
    projectionGeneratedAt,
  })

  const approvals = approvalRows.map((approval) => mapApprovalEntry(approval, projectById, taskById))
  const artifacts = artifactRows.map((artifact) => mapArtifactEntry(artifact, projectById, provenanceByArtifactId))
  const evidence = buildEvidenceEntries({
    projects,
    projectById,
    projectByConversationId,
    eventRows,
    provenanceRows,
    provenanceByArtifactId,
  })

  const filteredExecutions = executionEntries.filter((item) =>
    matchesTextFilters(item, query, [
      'projectName',
      'taskTitle',
      'summary',
      'providerPartnerLabel',
      'providerOrganizationId',
      'approvalStatus',
      'executionStatus',
      'revocationStatus',
    ]) && matchesExactFilter(item.executionStatus, input.status),
  )
  const filteredApprovals = approvals.filter((item) =>
    matchesTextFilters(item, query, ['projectName', 'taskTitle', 'requestSummary', 'providerPartnerLabel', 'status', 'riskLevel']) &&
    matchesExactFilter(item.status, input.status),
  )
  const filteredArtifacts = artifacts.filter((item) =>
    matchesTextFilters(item, query, ['projectName', 'title', 'type', 'sourceReference', 'provenanceStatus']) &&
    matchesExactFilter(item.type, input.status),
  )
  const filteredEvidence = evidence.filter((item) =>
    matchesTextFilters(item, query, ['projectName', 'summary', 'sourceReference', 'signatureStatus', 'kind']) &&
    matchesExactFilter(item.kind, input.status),
  )

  const selectedExecution = input.executionId?.trim()
    ? filteredExecutions.find((item) => item.id === input.executionId?.trim()) ?? null
    : null
  const selectedApproval = input.approvalId?.trim()
    ? filteredApprovals.find((item) => item.id === input.approvalId?.trim()) ?? null
    : null
  const selectedArtifact = input.artifactId?.trim()
    ? filteredArtifacts.find((item) => item.id === input.artifactId?.trim()) ?? null
    : null
  const selectedEvidence = input.evidenceId?.trim()
    ? filteredEvidence.find((item) => item.id === input.evidenceId?.trim()) ?? null
    : null
  const recovery = selectedExecution
    ? await buildRecoveryEntry({
        projectId: selectedExecution.projectId,
        projectName: selectedExecution.projectName,
        executionId: selectedExecution.id,
        generatedAt: projectionGeneratedAt,
      })
    : null

  return {
    scope,
    query,
    summary: {
      executions: filteredExecutions.length,
      approvedExecutions: filteredExecutions.filter((item) => item.approvalStatus === 'APPROVED').length,
      blockedExecutions: filteredExecutions.filter((item) => isBlockedExecutionStatus(item.executionStatus)).length,
      approvals: filteredApprovals.length,
      artifacts: filteredArtifacts.length,
      evidence: filteredEvidence.length,
      partners: partners.length,
    },
    partners,
    executions: filteredExecutions,
    approvals: filteredApprovals,
    artifacts: filteredArtifacts,
    evidence: filteredEvidence,
    selectedExecution,
    selectedApproval,
    selectedArtifact,
    selectedEvidence,
    recovery,
    references: {
      partnerSources: [
        'src/server/v8/federation/federation-service.ts',
        'src/db/schema.ts#federation_partners',
        'src/db/schema.ts#federation_partner_evidence',
        'src/db/schema.ts#federation_boundaries',
        'src/db/schema.ts#federation_credentials',
      ],
      runtimeSources: [
        'src/db/schema.ts#projects',
        'src/db/schema.ts#project_tasks',
        'src/db/schema.ts#project_approvals',
        'src/db/schema.ts#dispatch_tasks',
        'src/db/schema.ts#task_events',
      ],
      artifactSources: [
        'src/db/schema.ts#artifacts',
        'src/db/schema.ts#artifact_provenance',
        'src/server/v8/workspace/workspace-service.ts',
      ],
      evidenceSources: [
        'src/db/schema.ts#task_events',
        'src/db/schema.ts#artifact_provenance',
        'src/server/audit-service.ts',
      ],
    },
  }
}

export async function getFederatedExecutionRecord(
  scope: FederatedExecutionScope,
  id: string,
): Promise<FederatedExecutionEntry | null> {
  const snapshot = await getFederatedExecutionSnapshot(scope, { executionId: id })
  return snapshot.selectedExecution
}

export async function getFederatedApprovalRecord(
  scope: FederatedExecutionScope,
  id: string,
): Promise<FederatedApprovalEntry | null> {
  const snapshot = await getFederatedExecutionSnapshot(scope, { approvalId: id })
  return snapshot.selectedApproval
}

export async function getFederatedArtifactRecord(
  scope: FederatedExecutionScope,
  id: string,
): Promise<FederatedArtifactEntry | null> {
  const snapshot = await getFederatedExecutionSnapshot(scope, { artifactId: id })
  return snapshot.selectedArtifact
}

export async function getFederatedEvidenceRecord(
  scope: FederatedExecutionScope,
  id: string,
): Promise<FederatedEvidenceEntry | null> {
  const snapshot = await getFederatedExecutionSnapshot(scope, { evidenceId: id })
  return snapshot.selectedEvidence
}

export async function getFederatedRecoveryRecord(
  scope: FederatedExecutionScope,
  id: string,
): Promise<FederatedRecoveryEntry | null> {
  const execution = await getFederatedExecutionRecord(scope, id)
  if (!execution) return null
  return buildRecoveryEntry({
    projectId: execution.projectId,
    projectName: execution.projectName,
    executionId: execution.id,
    generatedAt: Date.now(),
  })
}

function buildExecutionEntries(input: {
  projects: ProjectRow[]
  projectById: Map<string, ProjectRow>
  projectByConversationId: Map<string, ProjectRow>
  taskRows: ProjectTaskRow[]
  taskById: Map<string, ProjectTaskRow>
  approvalByProjectTask: Map<string, ProjectApprovalRow>
  dispatchRows: DispatchTaskRow[]
  artifactsByConversationId: Map<string, ArtifactRow[]>
  provenanceByArtifactId: Map<string, ArtifactProvenanceRow>
  eventsByTaskId: Map<string, TaskEventRow[]>
  projectionGeneratedAt: number
}): FederatedExecutionEntry[] {
  const entries: FederatedExecutionEntry[] = []
  const dispatchByConversationTask = new Map(input.dispatchRows.map((row) => [`${row.conversationId}:${row.taskId}`, row]))

  for (const task of input.taskRows) {
    const project = input.projectById.get(task.projectId)
    if (!project) continue
    const dispatch = project.primaryConversationId ? dispatchByConversationTask.get(`${project.primaryConversationId}:${task.id}`) ?? null : null
    const approval = input.approvalByProjectTask.get(`${project.id}:${task.id}`) ?? null
    const request = approval?.request ?? {}
    const artifacts = project.primaryConversationId ? input.artifactsByConversationId.get(project.primaryConversationId) ?? [] : []
    const evidenceCount = countEvidenceForTask(task.id, dispatch?.id ?? null, artifacts, input.provenanceByArtifactId, input.eventsByTaskId)
    entries.push({
      id: dispatch ? `dispatch:${dispatch.id}` : `task:${task.id}`,
      kind: dispatch ? 'dispatch' : 'task',
      projectId: project.id,
      projectName: project.name,
      projectStatus: project.status,
      conversationId: project.primaryConversationId ?? null,
      taskId: task.id,
      taskTitle: task.title,
      taskStatus: task.status,
      executionStatus: dispatch?.currentState ?? task.status,
      approvalId: approval?.id ?? null,
      approvalStatus: approval?.status ?? 'UNDECLARED',
      providerOrganizationId: summarizeProviderOrganizationId(approval?.request ?? null, project.ownerId),
      providerPartnerLabel: summarizeProviderPartnerLabel(approval?.request ?? null, project.ownerId),
      revocationStatus: summarizeRevocationStatus(approval?.request ?? null),
      credentialBoundary: readStringField(request, ['credentialBoundary']) ?? null,
      inputClassification: readStringField(request, ['inputClassification']) ?? null,
      executionTimeWindow: summarizeExecutionWindow(request),
      partnerStatus: readStringField(request, ['partnerStatus', 'providerStatus']) ?? null,
      capabilityStatus: readStringField(request, ['capabilityStatus']) ?? null,
      replayReference: dispatch ? `dispatch:${dispatch.id}` : null,
      artifactCount: artifacts.length,
      evidenceCount,
      createdAt: dispatch?.createdAt ?? task.createdAt,
      updatedAt: dispatch?.updatedAt ?? task.updatedAt,
      summary: summarizeExecutionSummary(task.title, dispatch?.currentState ?? task.status, approval?.status ?? null),
    })
  }

  for (const dispatch of input.dispatchRows) {
    const project = input.projectByConversationId.get(dispatch.conversationId)
    if (!project) continue
    const task = input.taskById.get(dispatch.taskId)
    if (task) continue
    const artifacts = input.artifactsByConversationId.get(dispatch.conversationId) ?? []
    entries.push({
      id: `dispatch:${dispatch.id}`,
      kind: 'dispatch',
      projectId: project.id,
      projectName: project.name,
      projectStatus: project.status,
      conversationId: dispatch.conversationId,
      taskId: dispatch.taskId,
      taskTitle: dispatch.planItem.task ?? dispatch.taskId,
      taskStatus: deriveTaskStatusFromDispatchState(dispatch.currentState),
      executionStatus: dispatch.currentState,
      approvalId: null,
      approvalStatus: 'UNDECLARED',
      providerOrganizationId: project.ownerId,
      providerPartnerLabel: 'UNDECLARED',
      revocationStatus: 'UNKNOWN',
      credentialBoundary: null,
      inputClassification: null,
      executionTimeWindow: null,
      partnerStatus: null,
      capabilityStatus: null,
      replayReference: `dispatch:${dispatch.id}`,
      artifactCount: artifacts.length,
      evidenceCount: countDispatchEvidence(dispatch.id, input.eventsByTaskId, input.provenanceByArtifactId, artifacts),
      createdAt: dispatch.createdAt,
      updatedAt: dispatch.updatedAt,
      summary: summarizeExecutionSummary(dispatch.planItem.task ?? dispatch.taskId, dispatch.currentState, null),
    })
  }

  return entries
}

function buildEvidenceEntries(input: {
  projects: ProjectRow[]
  projectById: Map<string, ProjectRow>
  projectByConversationId: Map<string, ProjectRow>
  eventRows: TaskEventRow[]
  provenanceRows: ArtifactProvenanceRow[]
  provenanceByArtifactId: Map<string, ArtifactProvenanceRow>
}): FederatedEvidenceEntry[] {
  const entries: FederatedEvidenceEntry[] = []

  for (const event of input.eventRows) {
    const project = input.projectByConversationId.get(event.conversationId) ?? input.projectById.get(event.conversationId)
    if (!project) continue
    entries.push({
      id: `event:${event.id}`,
      kind: 'task_event',
      projectId: project.id,
      projectName: project.name,
      executionId: event.dispatchTaskRowId,
      approvalId: null,
      artifactId: null,
      taskId: event.taskId,
      runId: event.runId,
      actorType: event.actorType,
      actorId: event.actorId,
      sourceReference: event.correlationId,
      summary: summarizeEventPayload(event.payload),
      signatureStatus: 'not_applicable',
      replayReference: event.causationId ?? event.correlationId ?? null,
      anomalyStatus: event.payload && typeof event.payload === 'object' && !Array.isArray(event.payload) && 'anomaly' in event.payload ? 'flagged' : 'ok',
      createdAt: event.createdAt,
    })
  }

  for (const provenance of input.provenanceRows) {
    const project = input.projectByConversationId.get(provenance.conversationId) ?? input.projectById.get(provenance.conversationId)
    if (!project) continue
    const artifact = input.provenanceByArtifactId.get(provenance.artifactId)
    entries.push({
      id: `provenance:${provenance.id}`,
      kind: 'artifact_provenance',
      projectId: project.id,
      projectName: project.name,
      executionId: provenance.runId ?? provenance.taskId ?? null,
      approvalId: null,
      artifactId: provenance.artifactId,
      taskId: provenance.taskId,
      runId: provenance.runId,
      actorType: provenance.sourceKind,
      actorId: provenance.agentId,
      sourceReference: `artifact:${provenance.artifactId}`,
      summary: summarizeProvenanceReceipt(provenance.receipt, artifact?.artifactId ?? provenance.artifactId),
      signatureStatus: provenance.receipt ? 'attested' : 'missing',
      replayReference: provenance.runId ? `run:${provenance.runId}` : provenance.taskId ? `task:${provenance.taskId}` : null,
      anomalyStatus: provenance.receipt ? 'ok' : 'flagged',
      createdAt: provenance.createdAt,
    })
  }

  return entries.sort((a, b) => b.createdAt - a.createdAt)
}

function mapPartnerContext(partner: FederationPartnerSummary): FederatedExecutionPartnerContext {
  return {
    id: partner.id,
    name: partner.name,
    status: partner.status,
    trustLevel: partner.trustLevel,
    trustDecision: partner.trustDecision,
    credentialStatus: partner.credentialStatus,
    evidenceCount: partner.evidenceCount,
    boundaryVersion: partner.boundaryVersion,
    sourceVersion: partner.trustPolicyVersion ?? null,
    updatedAt: partner.updatedAt,
  }
}

function mapApprovalEntry(
  approval: ProjectApprovalRow,
  projectById: Map<string, ProjectRow>,
  taskById: Map<string, ProjectTaskRow>,
): FederatedApprovalEntry {
  const project = projectById.get(approval.projectId)
  const request = approval.request
  const providerOrganizationId = readStringField(request, ['providerOrganizationId', 'providerOrganization', 'organizationId']) ?? project?.ownerId ?? 'unknown'
  const providerPartnerLabel = readStringField(request, ['providerPartnerLabel', 'providerPartnerName', 'partnerLabel']) ?? 'UNDECLARED'
  return {
    id: approval.id,
    projectId: approval.projectId,
    projectName: project?.name ?? approval.projectId,
    taskId: approval.taskId ?? null,
    taskTitle: approval.taskId ? taskById.get(approval.taskId)?.title ?? null : null,
    status: approval.status,
    riskLevel: approval.riskLevel,
    requestSummary: summarizeRequest(request),
    providerOrganizationId,
    providerPartnerLabel,
    decisionReason: approval.decisionReason,
    resolvedBy: approval.resolvedBy,
    createdAt: approval.createdAt,
    resolvedAt: approval.resolvedAt ?? null,
  }
}

function mapArtifactEntry(
  artifact: ArtifactRow,
  projectById: Map<string, ProjectRow>,
  provenanceByArtifactId: Map<string, ArtifactProvenanceRow>,
): FederatedArtifactEntry {
  const project = Array.from(projectById.values()).find((project) => project.primaryConversationId === artifact.conversationId) ?? null
  const provenance = provenanceByArtifactId.get(artifact.id)
  return {
    id: artifact.id,
    projectId: project?.id ?? artifact.conversationId,
    projectName: project?.name ?? artifact.conversationId,
    conversationId: artifact.conversationId,
    title: artifact.title,
    type: artifact.type,
    version: artifact.version,
    parentArtifactId: artifact.parentArtifactId ?? null,
    provenanceStatus: provenance ? 'linked' : 'unlinked',
    sourceReference: provenance ? `provenance:${provenance.id}` : `artifact:${artifact.id}`,
    sourceKind: provenance?.sourceKind ?? 'unknown',
    returnStatus: provenance ? 'accepted' : 'pending',
    acceptedAt: provenance?.createdAt ?? null,
    createdByAgentId: artifact.createdByAgentId,
    createdAt: artifact.createdAt,
  }
}

function countEvidenceForTask(
  taskId: string,
  dispatchId: string | null,
  artifacts: ArtifactRow[],
  provenanceByArtifactId: Map<string, ArtifactProvenanceRow>,
  eventsByTaskId: Map<string, TaskEventRow[]>,
): number {
  const eventCount = eventsByTaskId.get(taskId)?.length ?? 0
  const provenanceCount = artifacts.filter((artifact) => provenanceByArtifactId.has(artifact.id)).length
  return eventCount + provenanceCount + (dispatchId ? 1 : 0)
}

function countDispatchEvidence(
  dispatchId: string,
  eventsByTaskId: Map<string, TaskEventRow[]>,
  provenanceByArtifactId: Map<string, ArtifactProvenanceRow>,
  artifacts: ArtifactRow[],
): number {
  const eventCount = Array.from(eventsByTaskId.values()).reduce((total, rows) => total + rows.filter((row) => row.dispatchTaskRowId === dispatchId).length, 0)
  const provenanceCount = artifacts.filter((artifact) => provenanceByArtifactId.has(artifact.id)).length
  return eventCount + provenanceCount
}

function summarizeExecutionSummary(taskTitle: string, status: string, approvalStatus: string | null): string {
  const approvalText = approvalStatus ? `approval ${approvalStatus}` : 'approval undeclared'
  return `${taskTitle} · ${status} · ${approvalText}`
}

function summarizeRequest(request: Record<string, unknown>): string {
  return (
    readStringField(request, ['summary', 'title', 'goal', 'description']) ??
    readStringField(request, ['task', 'request', 'reason']) ??
    'execution request'
  )
}

function summarizeEventPayload(payload: TaskEventRow['payload']): string {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>
    return (
      readStringField(record, ['summary', 'title', 'message', 'label', 'status']) ??
      `task event ${readStringField(record, ['type']) ?? 'update'}`
    )
  }
  return 'task event'
}

function summarizeProvenanceReceipt(receipt: Record<string, unknown> | null, fallback: string): string {
  if (!receipt) return `artifact ${fallback}`
  const summary = readStringField(receipt, ['summary', 'title', 'message', 'note'])
  if (summary) return summary
  return `artifact ${fallback}`
}

function summarizeProviderOrganizationId(request: Record<string, unknown> | null, fallback: string): string {
  if (!request) return fallback
  return readStringField(request, ['providerOrganizationId', 'providerOrganization', 'organizationId']) ?? fallback
}

function summarizeProviderPartnerLabel(request: Record<string, unknown> | null, fallback: string): string {
  if (!request) return 'UNDECLARED'
  return readStringField(request, ['providerPartnerLabel', 'providerPartnerName', 'partnerLabel']) ?? fallback
}

function summarizeRevocationStatus(request: Record<string, unknown> | null): string {
  if (!request) return 'UNKNOWN'
  return readStringField(request, ['revocationStatus', 'revoked', 'status']) ?? 'UNKNOWN'
}

function summarizeExecutionWindow(request: Record<string, unknown>): string | null {
  const value = request.executionTimeWindow
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const startsAt = (value as Record<string, unknown>).startsAt
  const endsAt = (value as Record<string, unknown>).endsAt
  if (typeof startsAt !== 'number' || typeof endsAt !== 'number') return null
  return `${startsAt}-${endsAt}`
}

function deriveTaskStatusFromDispatchState(state: DispatchTaskRow['currentState']): ProjectTaskRow['status'] {
  switch (state) {
    case 'running':
      return 'RUNNING'
    case 'waiting_dependency':
      return 'WAITING_DEPENDENCY'
    case 'waiting_input':
      return 'DRAFT'
    case 'waiting_approval':
      return 'REVIEW_REQUIRED'
    case 'verifying':
      return 'REVIEW_REQUIRED'
    case 'handed_off':
    case 'assigned':
      return 'READY'
    case 'completed':
      return 'COMPLETED'
    case 'failed':
      return 'FAILED'
    case 'cancelled':
      return 'CANCELLED'
    case 'queued':
    default:
      return 'READY'
  }
}

function isBlockedExecutionStatus(status: FederatedExecutionEntry['executionStatus']): boolean {
  return status === 'failed' || status === 'cancelled' || status === 'waiting_approval' || status === 'waiting_dependency'
}

function readStringField(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

function normalizeQuery(query?: string): string {
  return query?.trim().toLowerCase() ?? ''
}

function matchesTextFilters<T extends object>(item: T, query: string, fields: Array<keyof T>): boolean {
  if (!query) return true
  return fields.some((field) => {
    const value = (item as Record<string, unknown>)[field as string]
    return typeof value === 'string' && value.toLowerCase().includes(query)
  })
}

function matchesExactFilter(value: string | undefined | null, expected?: string) {
  if (!expected) return true
  return value?.trim().toLowerCase() === expected.trim().toLowerCase()
}

function groupBy<T>(rows: T[], getKey: (row: T) => string): Map<string, T[]> {
  const result = new Map<string, T[]>()
  for (const row of rows) {
    const key = getKey(row)
    const list = result.get(key) ?? []
    list.push(row)
    result.set(key, list)
  }
  return result
}

async function buildRecoveryEntry(input: {
  projectId: string
  projectName: string
  executionId: string
  generatedAt: number
}): Promise<FederatedRecoveryEntry | null> {
  const [snapshot, history] = await Promise.all([
    getProjectRecoverySnapshot(input.projectId),
    listProjectRecoveryHistory(input.projectId),
  ])

  const checkpoint = history.checkpoints[0] ?? null
  const replayDecision = history.decisions.find((decision) => decision.action === 'requeue_failed_tasks' || decision.action === 'release_expired_leases') ?? history.decisions[0] ?? null

  return {
    id: `recovery:${input.projectId}`,
    projectId: input.projectId,
    projectName: input.projectName,
    executionId: input.executionId,
    generatedAt: input.generatedAt,
    snapshot,
    checkpointCount: history.checkpoints.length,
    decisionCount: history.decisions.length,
    checkpoints: history.checkpoints.map((item) => ({
      id: item.id,
      label: item.label,
      summary: item.summary ?? null,
      createdBy: item.createdBy,
      createdAt: item.createdAt,
    })),
    decisions: history.decisions.map((item) => ({
      id: item.id,
      action: item.action,
      status: item.status,
      actorId: item.actorId,
      reason: item.reason ?? null,
      createdAt: item.createdAt,
    })),
    replayReference: replayDecision ? `decision:${replayDecision.id}` : checkpoint ? `checkpoint:${checkpoint.id}` : null,
  }
}

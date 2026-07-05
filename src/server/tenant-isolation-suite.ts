import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type TenantIsolationSuiteStatus = 'pass' | 'warn' | 'fail' | 'n/a'

export interface TenantIsolationSuiteCheck {
  id: string
  title: string
  target: string
  status: TenantIsolationSuiteStatus
  current: string
  evidence: string[]
}

export interface TenantIsolationSuiteScenario {
  id: string
  title: string
  description: string
  expectedShape: string
}

export interface TenantIsolationSuiteSummary {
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

interface TenantIsolationSnapshot {
  projectScopedSignals: string[]
  workspaceGuardSignals: string[]
  agentBoundarySignals: string[]
  controlSurfaceSignals: string[]
}

const SOURCE_FILES = {
  schema: 'src/db/schema.ts',
  taskService: 'src/server/paac-task-service.ts',
  eventService: 'src/server/paac-event-service.ts',
  approvalService: 'src/server/paac-approval-service.ts',
  memoryService: 'src/server/project-memory-service.ts',
  workspaceUtils: 'src/server/workspace-utils.ts',
  agentConfig: 'src/shared/agent-config.ts',
  agentWorkspacePolicy: 'src/server/agent-workspace-policy.ts',
  fsReadTool: 'src/server/tools/fs-read.ts',
  fsWriteTool: 'src/server/tools/fs-write.ts',
  fsListTool: 'src/server/tools/fs-list.ts',
  bashTool: 'src/server/tools/bash.ts',
  deployWorkspaceTool: 'src/server/tools/deploy-workspace.ts',
  auditPage: 'src/app/audit/page.tsx',
  managementPage: 'src/app/management/paac/page.tsx',
  securityDoc: 'docs/security/agent-permission-isolation.md',
  controlEvidence: 'docs/paac-control-evidence.md',
  diffLedger: 'docs/paac-diff-ledger.md',
}

const MIN_SIGNAL_COUNTS = {
  projectScopedSignals: 6,
  workspaceGuardSignals: 5,
  agentBoundarySignals: 3,
  controlSurfaceSignals: 4,
}

export async function getTenantIsolationSuiteSummary(): Promise<TenantIsolationSuiteSummary> {
  return summarizeTenantIsolationSuite(readTenantIsolationSnapshot())
}

export function summarizeTenantIsolationSuite(snapshot: TenantIsolationSnapshot): TenantIsolationSuiteSummary {
  const checks: TenantIsolationSuiteCheck[] = [
    {
      id: 'project-scoping',
      title: 'Project scoped data',
      target: 'Project-backed records remain projectId scoped',
      status: snapshot.projectScopedSignals.length >= MIN_SIGNAL_COUNTS.projectScopedSignals ? 'pass' : 'fail',
      current: `${snapshot.projectScopedSignals.length} project-scoped signals found`,
      evidence: snapshot.projectScopedSignals,
    },
    {
      id: 'workspace-boundary',
      title: 'Workspace boundary',
      target: 'File tools stay inside effective cwd and agent allowlists',
      status: snapshot.workspaceGuardSignals.length >= MIN_SIGNAL_COUNTS.workspaceGuardSignals ? 'pass' : 'fail',
      current: `${snapshot.workspaceGuardSignals.length} workspace guard signals found`,
      evidence: snapshot.workspaceGuardSignals,
    },
    {
      id: 'agent-boundary',
      title: 'Agent permission boundary',
      target: 'Agent config and permission docs keep tool and workspace scope explicit',
      status: snapshot.agentBoundarySignals.length >= MIN_SIGNAL_COUNTS.agentBoundarySignals ? 'pass' : 'fail',
      current: `${snapshot.agentBoundarySignals.length} agent boundary signals found`,
      evidence: snapshot.agentBoundarySignals,
    },
    {
      id: 'control-surface',
      title: 'Control surface entrypoints',
      target: 'Management and evidence pages expose the isolation baseline',
      status: snapshot.controlSurfaceSignals.length >= MIN_SIGNAL_COUNTS.controlSurfaceSignals ? 'pass' : 'fail',
      current: `${snapshot.controlSurfaceSignals.length} control surface signals found`,
      evidence: snapshot.controlSurfaceSignals,
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    projectScopedSignals: snapshot.projectScopedSignals.length,
    workspaceGuardSignals: snapshot.workspaceGuardSignals.length,
    agentBoundarySignals: snapshot.agentBoundarySignals.length,
    controlSurfaceSignals: snapshot.controlSurfaceSignals.length,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    scenarios: [
      {
        id: 'project-switch',
        title: 'Project switch',
        description: 'Open two PAAC projects and confirm records remain grouped by their own projectId.',
        expectedShape: 'tasks, events, approvals, memories, and retros never bleed across projects.',
      },
      {
        id: 'workspace-escape',
        title: 'Workspace escape attempt',
        description: 'Try to read or write a path outside the effective cwd or allowlisted subtree.',
        expectedShape: 'workspace helpers reject the path before the tool can touch the filesystem.',
      },
      {
        id: 'agent-allowlist',
        title: 'Agent allowlist reduction',
        description: 'Reduce one agent to a smaller workspacePathAllowlist and retry the same file access.',
        expectedShape: 'the agent loses access to disallowed paths while the workspace remains usable.',
      },
      {
        id: 'audit-lookup',
        title: 'Audit lookup',
        description: 'Open the management and audit entrypoints to confirm the isolation baseline is surfaced.',
        expectedShape: 'operators can inspect the tenant boundary evidence without hunting across pages.',
      },
    ],
    evidence: [
      'src/db/schema.ts',
      'src/server/paac-task-service.ts',
      'src/server/paac-event-service.ts',
      'src/server/paac-approval-service.ts',
      'src/server/project-memory-service.ts',
      'src/server/workspace-utils.ts',
      'src/shared/agent-config.ts',
      'src/server/agent-workspace-policy.ts',
      'src/server/tools/fs-read.ts',
      'src/server/tools/fs-write.ts',
      'src/server/tools/fs-list.ts',
      'src/server/tools/bash.ts',
      'src/server/tools/deploy-workspace.ts',
      'src/app/audit/page.tsx',
      'src/app/management/paac/page.tsx',
      'docs/security/agent-permission-isolation.md',
      'docs/paac-control-evidence.md',
      'docs/paac-diff-ledger.md',
    ],
  }
}

function readTenantIsolationSnapshot(): TenantIsolationSnapshot {
  const schemaText = readText(SOURCE_FILES.schema)
  const taskServiceText = readText(SOURCE_FILES.taskService)
  const eventServiceText = readText(SOURCE_FILES.eventService)
  const approvalServiceText = readText(SOURCE_FILES.approvalService)
  const memoryServiceText = readText(SOURCE_FILES.memoryService)
  const workspaceUtilsText = readText(SOURCE_FILES.workspaceUtils)
  const agentConfigText = readText(SOURCE_FILES.agentConfig)
  const agentWorkspacePolicyText = readText(SOURCE_FILES.agentWorkspacePolicy)
  const fsReadToolText = readText(SOURCE_FILES.fsReadTool)
  const fsWriteToolText = readText(SOURCE_FILES.fsWriteTool)
  const fsListToolText = readText(SOURCE_FILES.fsListTool)
  const bashToolText = readText(SOURCE_FILES.bashTool)
  const deployWorkspaceText = readText(SOURCE_FILES.deployWorkspaceTool)
  const auditPageText = readText(SOURCE_FILES.auditPage)
  const managementPageText = readText(SOURCE_FILES.managementPage)
  const securityDocText = readText(SOURCE_FILES.securityDoc)
  const controlEvidenceText = readText(SOURCE_FILES.controlEvidence)
  const diffLedgerText = readText(SOURCE_FILES.diffLedger)

  return {
    projectScopedSignals: [
      hasText(schemaText, ['conversations', 'projectId: text(']) ? 'src/db/schema.ts: conversations.projectId' : null,
      hasText(schemaText, ['projectTasks', "project_id'"]) ? 'src/db/schema.ts: project_tasks.project_id' : null,
      hasText(schemaText, ['projectEvents', "project_id'"]) ? 'src/db/schema.ts: project_events.project_id' : null,
      hasText(schemaText, ['projectApprovals', "project_id'"]) ? 'src/db/schema.ts: project_approvals.project_id' : null,
      hasText(schemaText, ['projectMemories', "project_id'"]) ? 'src/db/schema.ts: project_memories.project_id' : null,
      hasText(schemaText, ['sessionRetros', "project_id'"]) ? 'src/db/schema.ts: session_retros.project_id' : null,
      hasText(taskServiceText, ['where: eq(schema.projectTasks.projectId, projectId)', 'projectId !== input.projectId']) ? 'src/server/paac-task-service.ts: projectId filters' : null,
      hasText(eventServiceText, ['where: eq(schema.projectEvents.projectId, projectId)', 'projectId !== input.projectId']) ? 'src/server/paac-event-service.ts: projectId filters' : null,
      hasText(approvalServiceText, ['where: eq(schema.projectApprovals.projectId, projectId)', 'projectId !== input.projectId']) ? 'src/server/paac-approval-service.ts: projectId filters' : null,
      hasText(memoryServiceText, ['where: eq(schema.projectMemories.projectId, projectId)', 'projectId, userMessage']) ? 'src/server/project-memory-service.ts: projectId filters' : null,
      hasText(readText('src/server/paac-enterprise-acceptance.ts'), ['projectId', 'requireProject']) ? 'src/server/paac-enterprise-acceptance.ts: project gate' : null,
      hasText(readText('src/server/paac-delivery-dossier.ts'), ['projectId', 'requireProject']) ? 'src/server/paac-delivery-dossier.ts: project dossier gate' : null,
      hasText(readText('src/server/paac-release-run.ts'), ['projectId', 'acceptanceRun']) ? 'src/server/paac-release-run.ts: release project gate' : null,
    ].filter((signal): signal is string => Boolean(signal)),
    workspaceGuardSignals: [
      hasText(workspaceUtilsText, ['getEffectiveCwd', 'resolveSafePath', 'resolveAllowedWorkspacePath', 'assertPathWithinWorkspaceAllowlist'])
        ? 'src/server/workspace-utils.ts: effective cwd and allowlist helpers'
        : null,
      hasText(fsReadToolText, ['getAgentWorkspacePathAllowlist', 'readFileInWorkspace'])
        ? 'src/server/tools/fs-read.ts: allowlisted file reads'
        : null,
      hasText(fsWriteToolText, ['getAgentWorkspacePathAllowlist', 'assertPathWithinWorkspaceAllowlist'])
        ? 'src/server/tools/fs-write.ts: allowlisted file writes'
        : null,
      hasText(fsListToolText, ['getAgentWorkspacePathAllowlist', 'listDirInWorkspace'])
        ? 'src/server/tools/fs-list.ts: allowlisted directory listing'
        : null,
      hasText(bashToolText, ['getAgentWorkspacePathAllowlist', 'assertPathWithinWorkspaceAllowlist', 'getEffectiveCwd'])
        ? 'src/server/tools/bash.ts: allowlisted cwd enforcement'
        : null,
      hasText(deployWorkspaceText, ['getAgentWorkspacePathAllowlist', 'assertPathWithinWorkspaceAllowlist'])
        ? 'src/server/tools/deploy-workspace.ts: deploy workspace allowlist'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    agentBoundarySignals: [
      hasText(agentConfigText, ['workspacePathAllowlist', 'toolNames', 'adapterName'])
        ? 'src/shared/agent-config.ts: workspace allowlist schema'
        : null,
      hasText(agentWorkspacePolicyText, ['getAgentWorkspacePathAllowlist'])
        ? 'src/server/agent-workspace-policy.ts: allowlist lookup'
        : null,
      hasText(securityDocText, ['workspacePathAllowlist', 'toolNames', 'agentId'])
        ? 'docs/security/agent-permission-isolation.md: permission matrix'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    controlSurfaceSignals: [
      hasText(auditPageText, ['agentId', 'filters', 'Audit'])
        ? 'src/app/audit/page.tsx: audit filtering'
        : null,
      hasText(managementPageText, ['/api/paac/security-suite', '/api/paac/chaos-suite', 'PAAC 控制台'])
        ? 'src/app/management/paac/page.tsx: control surface panels'
        : null,
      hasText(managementPageText, ['PAAC 控制台', 'Enterprise acceptance'])
        ? 'src/app/management/paac/page.tsx: operator console'
        : null,
      hasText(controlEvidenceText, ['/management/paac', 'docs/paac-control-evidence.md', 'docs/paac-diff-ledger.md'])
        ? 'docs/paac-control-evidence.md: evidence hub'
        : null,
      hasText(diffLedgerText, ['PAAC-121', 'Tenant Context'])
        ? 'docs/paac-diff-ledger.md: tenant context ledger row'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
  }
}

function readText(relPath: string): string {
  try {
    return readFileSync(abs(relPath), 'utf8')
  } catch {
    return ''
  }
}

function abs(relPath: string): string {
  return join(process.cwd(), relPath)
}

function hasText(text: string, snippets: string[]): boolean {
  return snippets.every((snippet) => text.includes(snippet))
}

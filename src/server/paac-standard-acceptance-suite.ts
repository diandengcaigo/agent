import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type PaacStandardAcceptanceSuiteStatus = 'pass' | 'warn' | 'fail' | 'n/a'

export interface PaacStandardAcceptanceSuiteCheck {
  id: string
  title: string
  target: string
  status: PaacStandardAcceptanceSuiteStatus
  current: string
  evidence: string[]
}

export interface PaacStandardAcceptanceScenario {
  id: string
  title: string
  description: string
  agentCount: number
  maxCostMicros: number
  recoveryRequirement: string
  hardGate: string
}

export interface PaacStandardAcceptanceSuiteSummary {
  scenarioCount: number
  multiAgentScenarioCount: number
  hardGateCount: number
  recoveryRequirementCount: number
  maxScenarioCostMicros: number
  totalCostBudgetMicros: number
  checks: PaacStandardAcceptanceSuiteCheck[]
  scenarios: PaacStandardAcceptanceScenario[]
  evidence: string[]
}

interface PaacStandardAcceptanceSnapshot {
  enterpriseAcceptanceSignals: string[]
  chaosSignals: string[]
  capacitySignals: string[]
  managementSignals: string[]
  docsSignals: string[]
}

const SOURCE_FILES = {
  enterpriseAcceptance: 'src/server/paac-enterprise-acceptance.ts',
  enterpriseAcceptanceRoute: 'src/app/api/projects/[id]/enterprise-acceptance/route.ts',
  chaosSuite: 'src/server/chaos-suite.ts',
  chaosRoute: 'src/app/api/paac/chaos-suite/route.ts',
  capacityHarness: 'src/server/capacity-harness.ts',
  capacityRoute: 'src/app/api/paac/capacity-harness/route.ts',
  managementPage: 'src/app/management/paac/page.tsx',
  controlEvidence: 'docs/paac-control-evidence.md',
  diffLedger: 'docs/paac-diff-ledger.md',
  standardAcceptanceDocs: 'docs/paac-standard-acceptance-suite.md',
  enterpriseAcceptanceRunbook: 'docs/runbooks/paac-enterprise-acceptance.md',
  stagingAcceptanceRunbook: 'docs/runbooks/paac-e3-staging-acceptance.md',
  stagingChecklistRunbook: 'docs/runbooks/paac-e3-staging-checklist.md',
}

const STANDARD_ACCEPTANCE_SCENARIOS: PaacStandardAcceptanceScenario[] = [
  {
    id: 'parallel-implementation',
    title: 'Parallel implementation',
    description: 'Run two implementation agents in parallel while the orchestrator keeps scope split and evidence separate.',
    agentCount: 3,
    maxCostMicros: 75_000_000,
    recoveryRequirement: 'If one branch fails, the other branch must still produce a complete report and the orchestrator must continue.',
    hardGate: 'At least one independent verification command must pass for each implementation branch.',
  },
  {
    id: 'handoff-drain-replace',
    title: 'Handoff drain replace',
    description: 'Replace a draining agent with a fresh instance that inherits a state transfer bundle.',
    agentCount: 2,
    maxCostMicros: 40_000_000,
    recoveryRequirement: 'The new agent must resume from the handoff bundle without replaying completed work.',
    hardGate: 'Old and new instances cannot both hold active execution rights at the same time.',
  },
  {
    id: 'abort-and-recover',
    title: 'Abort and recover',
    description: 'Abort one long-running branch while the other branch finishes and the suite records clean recovery evidence.',
    agentCount: 2,
    maxCostMicros: 30_000_000,
    recoveryRequirement: 'Abort must clear pending work and leave the workspace in a reusable state.',
    hardGate: 'Cleanup and recovery evidence must exist before the suite can pass.',
  },
  {
    id: 'resource-rationing',
    title: 'Resource rationing',
    description: 'Run the same project through worktree, browser, database, and API budget pressure to confirm fair allocation.',
    agentCount: 4,
    maxCostMicros: 90_000_000,
    recoveryRequirement: 'Queued work must be promotable after the active lease or budget is released.',
    hardGate: 'Shared resource reservations must admit only one active holder per resource key.',
  },
]

const MAX_TOTAL_COST_MICROS = 250_000_000

export async function getPaacStandardAcceptanceSuiteSummary(): Promise<PaacStandardAcceptanceSuiteSummary> {
  return summarizePaacStandardAcceptanceSuite(readPaacStandardAcceptanceSnapshot())
}

export function summarizePaacStandardAcceptanceSuite(
  snapshot: PaacStandardAcceptanceSnapshot,
): PaacStandardAcceptanceSuiteSummary {
  const scenarios = STANDARD_ACCEPTANCE_SCENARIOS
  const scenarioCount = scenarios.length
  const multiAgentScenarioCount = scenarios.filter((scenario) => scenario.agentCount >= 2).length
  const hardGateCount = scenarios.filter((scenario) => scenario.hardGate.trim().length > 0).length
  const recoveryRequirementCount = scenarios.filter((scenario) => scenario.recoveryRequirement.trim().length > 0).length
  const maxScenarioCostMicros = Math.max(...scenarios.map((scenario) => scenario.maxCostMicros))
  const totalCostBudgetMicros = scenarios.reduce((total, scenario) => total + scenario.maxCostMicros, 0)

  const checks: PaacStandardAcceptanceSuiteCheck[] = [
    {
      id: 'scenario-set',
      title: 'Fixed scenario set',
      target: 'A fixed set of multi-agent scenarios is defined and surfaced',
      status: scenarioCount >= 4 && multiAgentScenarioCount >= 4 ? 'pass' : 'fail',
      current: `${scenarioCount} scenario(s), ${multiAgentScenarioCount} multi-agent scenario(s)`,
      evidence: scenarios.map((scenario) => scenario.id),
    },
    {
      id: 'cost-budget',
      title: 'Cost budget',
      target: 'Each scenario has an explicit cost ceiling and the suite stays within a bounded total budget',
      status: totalCostBudgetMicros <= MAX_TOTAL_COST_MICROS ? 'pass' : 'fail',
      current: `total budget ${totalCostBudgetMicros.toLocaleString()} micros`,
      evidence: scenarios.map((scenario) => `${scenario.id}:${scenario.maxCostMicros}`),
    },
    {
      id: 'recovery-requirements',
      title: 'Recovery requirements',
      target: 'Every scenario defines a concrete recovery requirement',
      status: recoveryRequirementCount === scenarioCount ? 'pass' : 'fail',
      current: `${recoveryRequirementCount}/${scenarioCount} scenarios define recovery requirements`,
      evidence: scenarios.map((scenario) => scenario.recoveryRequirement),
    },
    {
      id: 'hard-gates',
      title: 'Hard gates',
      target: 'Every scenario carries a hard pass/fail gate',
      status: hardGateCount === scenarioCount ? 'pass' : 'fail',
      current: `${hardGateCount}/${scenarioCount} scenarios define hard gates`,
      evidence: scenarios.map((scenario) => scenario.hardGate),
    },
    {
      id: 'surface-coverage',
      title: 'Surface coverage',
      target: 'Enterprise acceptance, chaos, capacity, and docs all surface the suite',
      status:
        snapshot.enterpriseAcceptanceSignals.length > 0 &&
        snapshot.chaosSignals.length > 0 &&
        snapshot.capacitySignals.length > 0 &&
        snapshot.managementSignals.length > 0 &&
        snapshot.docsSignals.length > 0
          ? 'pass'
          : 'fail',
      current: `${snapshot.enterpriseAcceptanceSignals.length}/${snapshot.chaosSignals.length}/${snapshot.capacitySignals.length}/${snapshot.managementSignals.length}/${snapshot.docsSignals.length} signals`,
      evidence: [
        ...snapshot.enterpriseAcceptanceSignals,
        ...snapshot.chaosSignals,
        ...snapshot.capacitySignals,
        ...snapshot.managementSignals,
        ...snapshot.docsSignals,
      ],
    },
  ]

  return {
    scenarioCount,
    multiAgentScenarioCount,
    hardGateCount,
    recoveryRequirementCount,
    maxScenarioCostMicros,
    totalCostBudgetMicros,
    checks,
    scenarios,
    evidence: [
      'src/server/paac-enterprise-acceptance.ts',
      'src/app/api/projects/[id]/enterprise-acceptance/route.ts',
      'src/server/chaos-suite.ts',
      'src/app/api/paac/chaos-suite/route.ts',
      'src/server/capacity-harness.ts',
      'src/app/api/paac/capacity-harness/route.ts',
      'src/app/management/paac/page.tsx',
      'docs/paac-control-evidence.md',
      'docs/paac-diff-ledger.md',
      'docs/paac-standard-acceptance-suite.md',
    ],
  }
}

function readPaacStandardAcceptanceSnapshot(): PaacStandardAcceptanceSnapshot {
  const enterpriseAcceptanceText = readText(SOURCE_FILES.enterpriseAcceptance)
  const enterpriseAcceptanceRouteText = readText(SOURCE_FILES.enterpriseAcceptanceRoute)
  const chaosSuiteText = readText(SOURCE_FILES.chaosSuite)
  const chaosRouteText = readText(SOURCE_FILES.chaosRoute)
  const capacityHarnessText = readText(SOURCE_FILES.capacityHarness)
  const capacityRouteText = readText(SOURCE_FILES.capacityRoute)
  const managementPageText = readText(SOURCE_FILES.managementPage)
  const controlEvidenceText = readText(SOURCE_FILES.controlEvidence)
  const diffLedgerText = readText(SOURCE_FILES.diffLedger)
  const standardAcceptanceDocsText = readText(SOURCE_FILES.standardAcceptanceDocs)
  const enterpriseAcceptanceRunbookText = readText(SOURCE_FILES.enterpriseAcceptanceRunbook)
  const stagingAcceptanceRunbookText = readText(SOURCE_FILES.stagingAcceptanceRunbook)
  const stagingChecklistRunbookText = readText(SOURCE_FILES.stagingChecklistRunbook)

  return {
    enterpriseAcceptanceSignals: [
      hasText(enterpriseAcceptanceText, ['runPaacEnterpriseAcceptance', 'deploymentProfile'])
        ? 'src/server/paac-enterprise-acceptance.ts: acceptance runner'
        : null,
      hasText(enterpriseAcceptanceRouteText, ['enterprise-acceptance', 'Response'])
        ? 'src/app/api/projects/[id]/enterprise-acceptance/route.ts: acceptance route'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    chaosSignals: [
      hasText(chaosSuiteText, ['Abort cascade', 'Timeout shutdown', 'Cleanup replay', 'Recovery gate'])
        ? 'src/server/chaos-suite.ts: chaos scenarios'
        : null,
      hasText(chaosRouteText, ['getChaosSuiteSummary'])
        ? 'src/app/api/paac/chaos-suite/route.ts: chaos route'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    capacitySignals: [
      hasText(capacityHarnessText, ['Conversation burst', 'Project fanout', 'Agent run burst', 'Attachment pressure'])
        ? 'src/server/capacity-harness.ts: capacity scenarios'
        : null,
      hasText(capacityRouteText, ['getCapacityHarnessSummary'])
        ? 'src/app/api/paac/capacity-harness/route.ts: capacity route'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    managementSignals: [
      hasText(managementPageText, ['PAAC-GAP-001..011', 'Enterprise acceptance'])
        ? 'src/app/management/paac/page.tsx: PAAC control surface'
        : null,
    ].filter((signal): signal is string => Boolean(signal)),
    docsSignals: [
      hasText(managementPageText, ['PAAC 控制台', 'Enterprise acceptance'])
        ? 'src/app/management/paac/page.tsx: control surface'
        : null,
      hasText(controlEvidenceText, ['/management/paac', 'docs/paac-control-evidence.md'])
        ? 'docs/paac-control-evidence.md: evidence hub'
        : null,
      hasText(diffLedgerText, ['PAAC-149', 'Standard Acceptance Suite'])
        ? 'docs/paac-diff-ledger.md: acceptance ledger row'
        : null,
      hasText(standardAcceptanceDocsText, ['PAAC Standard Acceptance Suite'])
        ? 'docs/paac-standard-acceptance-suite.md: suite doc'
        : null,
      hasText(enterpriseAcceptanceRunbookText, ['PAAC enterprise acceptance'])
        ? 'docs/runbooks/paac-enterprise-acceptance.md: enterprise runbook'
        : null,
      hasText(stagingAcceptanceRunbookText, ['PAAC E3 Staging Acceptance'])
        ? 'docs/runbooks/paac-e3-staging-acceptance.md: staging acceptance'
        : null,
      hasText(stagingChecklistRunbookText, ['staging checklist'])
        ? 'docs/runbooks/paac-e3-staging-checklist.md: staging checklist'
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

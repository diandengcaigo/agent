'use client'

import { Activity, Boxes, ClipboardCheck, FolderKanban, ShieldCheck, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import {
  Panel,
  StatBlock,
  EmptyState,
  TraceRow,
  TenantContextRow,
  EvalGateRow,
  CapacityMetricRow,
  ChaosCheckRow,
  SupplyChainRow,
  SloRow,
  GateCheckRow,
} from '@/components/paac/page-helpers'
import type {
  TenantContextCheck,
  AgentEvalGateCheck,
  CapacityHarnessMetric,
  ChaosSuiteCheck,
  ObservabilitySloStatus,
} from '@/components/paac/types'

/* ── Tenant context types ── */

interface TenantContextScenario {
  id: string
  title: string
  description: string
  expectedShape: string
}

interface TenantContextSummary {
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

/* ── Agent eval gate types ── */

interface AgentEvalGateSummary {
  totalCases: number
  passedCases: number
  failedCases: number
  checks: AgentEvalGateCheck[]
  evidence: string[]
}

/* ── Capacity harness types ── */

interface CapacityHarnessScenario {
  id: string
  title: string
  description: string
  expectedShape: string
}

interface CapacityHarnessSummary {
  totalRecords: number
  loadScore: number
  metrics: CapacityHarnessMetric[]
  scenarios: CapacityHarnessScenario[]
  evidence: string[]
}

/* ── Chaos suite types ── */

interface ChaosSuiteScenario {
  id: string
  title: string
  description: string
  expectedShape: string
}

interface ChaosSuiteSummary {
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ChaosSuiteCheck[]
  scenarios: ChaosSuiteScenario[]
  evidence: string[]
}

/* ── Supply chain types ── */

interface SupplyChainDependencyEntry {
  name: string
  version: string
  source: 'dependencies' | 'devDependencies'
}

interface SupplyChainSummary {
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

interface SupplyChainSbomFragment {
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

interface SupplyChainGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

interface SupplyChainGateSummary {
  sbomReady: boolean
  provenanceReady: boolean
  auditReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: SupplyChainGateCheck[]
  evidence: string[]
}

interface SupplyChainProvenanceSlotSummary {
  slotId: string
  slotDefined: boolean
  externalAttestationReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

/* ── Runtime benchmark / final BOM types ── */

interface RuntimeBenchmarkFinalBomEntry {
  id: string
  title: string
  status: 'pass' | 'warn' | 'fail'
  evidence: string[]
}

interface RuntimeBenchmarkFinalBomSummary {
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

/* ── Usage summary types ── */

interface UsageBucket {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheCreationTokens: number
  totalTokens: number
  runs: number
}

interface UsageSummary {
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

/* ── PaacComposeGate types ── */

interface PaacComposeGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

interface PaacComposeGateSummary {
  configReady: boolean
  daemonReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacComposeGateCheck[]
  evidence: string[]
}

/* ── PaacPostgresqlBootstrapGate types ── */

interface PaacPostgresqlBootstrapCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

interface PaacPostgresqlBootstrapGateSummary {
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

/* ── Observability types ── */

interface ObservabilitySummary {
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

interface ObservabilityGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

interface ObservabilityGateSummary {
  platform: string
  otelConfigured: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ObservabilityGateCheck[]
  evidence: string[]
}

/* ═══════════════════════════════════════════
   TenantContext
   ═══════════════════════════════════════════ */

export function TenantContextPanel({ summary }: { summary: TenantContextSummary | null }) {
  return (
    <Panel
      icon={<FolderKanban className="size-4 text-muted-foreground" />}
      title="Tenant context"
      description="Keep the active project, release, dossier, and acceptance context visible in one baseline."
    >
      <div className="grid gap-3 rounded-2xl border bg-background p-4">
        <div className="grid gap-2 sm:grid-cols-4">
          <StatBlock label="Identity" value={summary?.identitySignals ?? 0} sublabel="/ identity signals" />
          <StatBlock label="Runtime" value={summary?.runtimeSignals ?? 0} sublabel="/ runtime signals" />
          <StatBlock label="Management" value={summary?.managementSignals ?? 0} sublabel="/ management signals" />
          <StatBlock label="Docs" value={summary?.documentationSignals ?? 0} sublabel="/ documentation signals" />
        </div>
        <div className="grid gap-2">
          {summary?.checks.length ? (
            summary.checks.map((check) => <TenantContextRow key={check.id} check={check} />)
          ) : (
            <EmptyState>暂无 tenant context 摘要。</EmptyState>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {summary?.scenarios.length ? (
            summary.scenarios.map((scenario) => (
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
  )
}

/* ═══════════════════════════════════════════
   AgentEvalGate
   ═══════════════════════════════════════════ */

export function AgentEvalGatePanel({ summary }: { summary: AgentEvalGateSummary | null }) {
  return (
    <Panel
      icon={<ClipboardCheck className="size-4 text-muted-foreground" />}
      title="Agent eval gate"
      description="Validate task result parsing and evaluation outcomes against representative positive and negative cases."
    >
      <div className="grid gap-3 rounded-2xl border bg-background p-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <StatBlock label="Total cases" value={summary?.totalCases ?? 0} sublabel="/ evaluation cases" />
          <StatBlock label="Passed cases" value={summary?.passedCases ?? 0} sublabel="/ passed" />
          <StatBlock label="Failed cases" value={summary?.failedCases ?? 0} sublabel="/ failed" />
        </div>
        <div className="grid gap-2">
          {summary?.checks.length ? (
            summary.checks.map((check) => <EvalGateRow key={check.id} check={check} />)
          ) : (
            <EmptyState>暂无 eval gate 摘要。</EmptyState>
          )}
        </div>
        <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
          该门禁复用 `task-result-report` 的真实判定逻辑，不单独维护一套平行评估规则。
        </div>
      </div>
    </Panel>
  )
}

/* ═══════════════════════════════════════════
   CapacityHarness
   ═══════════════════════════════════════════ */

export function CapacityHarnessPanel({ summary }: { summary: CapacityHarnessSummary | null }) {
  return (
    <Panel
      icon={<Activity className="size-4 text-muted-foreground" />}
      title="Capacity harness"
      description="Measure the current local load envelope from the real data model and review the busiest spots."
    >
      <div className="grid gap-3 rounded-2xl border bg-background p-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <StatBlock label="Total records" value={summary?.totalRecords ?? 0} sublabel="/ database records" />
          <StatBlock label="Load score" value={summary?.loadScore ?? 0} sublabel="/ load envelope" />
          <StatBlock label="Scenarios" value={summary?.scenarios.length ?? 0} sublabel="/ test scenarios" />
        </div>
        <div className="grid gap-2">
          {summary?.metrics.length ? (
            summary.metrics.map((metric) => <CapacityMetricRow key={metric.id} metric={metric} />)
          ) : (
            <EmptyState>暂无容量摘要。</EmptyState>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {summary?.scenarios.length ? (
            summary.scenarios.map((scenario) => (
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
          容量 harness 只看本地真实表规模和密度，用来先卡住"当前仓库能承受的负载形状"。
        </div>
      </div>
    </Panel>
  )
}

/* ═══════════════════════════════════════════
   ChaosSuite
   ═══════════════════════════════════════════ */

export function ChaosSuitePanel({ summary }: { summary: ChaosSuiteSummary | null }) {
  return (
    <Panel
      icon={<TriangleAlert className="size-4 text-muted-foreground" />}
      title="Chaos suite"
      description="Check abort, timeout, cleanup, and recovery coverage across the current runtime surfaces."
    >
      <div className="grid gap-3 rounded-2xl border bg-background p-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <StatBlock label="Signals" value={summary?.totalSignals ?? 0} sublabel="/ total signals" />
          <StatBlock label="Passed" value={summary?.passedSignals ?? 0} sublabel="/ passed" />
          <StatBlock label="Failed" value={summary?.failedSignals ?? 0} sublabel="/ failed" />
        </div>
        <div className="grid gap-2">
          {summary?.checks.length ? (
            summary.checks.map((check) => <ChaosCheckRow key={check.id} check={check} />)
          ) : (
            <EmptyState>暂无 chaos 摘要。</EmptyState>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {summary?.scenarios.length ? (
            summary.scenarios.map((scenario) => (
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
  )
}

/* ═══════════════════════════════════════════
   SupplyChain
   ═══════════════════════════════════════════ */

export function SupplyChainPanel({
  summary,
  sbom,
  gateSummary,
  provenanceSlotSummary,
}: {
  summary: SupplyChainSummary | null
  sbom: SupplyChainSbomFragment | null
  gateSummary: SupplyChainGateSummary | null
  provenanceSlotSummary: SupplyChainProvenanceSlotSummary | null
}) {
  return (
    <Panel
      icon={<ShieldCheck className="size-4 text-muted-foreground" />}
      title="Supply chain baseline"
      description="Track dependency inventory, SBOM fragment, and the attestation gap that still keeps provenance external."
    >
      <div className="grid gap-3 rounded-2xl border bg-background p-4">
        <div className="grid gap-2 sm:grid-cols-4">
          <StatBlock label="Deps" value={summary?.directDependencyCount ?? 0} sublabel="/ direct" />
          <StatBlock label="Dev deps" value={summary?.devDependencyCount ?? 0} sublabel="/ dev" />
          <StatBlock label="SBOM ready" value={summary?.sbomReady ? 1 : 0} sublabel={summary?.sbomReady ? 'ready' : 'pending'} />
          <StatBlock label="Provenance" value={summary?.provenanceReady ? 1 : 0} sublabel={summary?.provenanceReady ? 'attested' : 'awaiting'} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <StatBlock
            label="SBOM fragment"
            value={sbom?.ready ? 1 : 0}
            sublabel={sbom ? `${sbom.componentCount} components ready` : 'SBOM fragment unavailable'}
          />
          <StatBlock
            label="Export format"
            value={sbom ? 1 : 0}
            sublabel={sbom?.format ?? 'paac-sbom-fragment-v1'}
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <StatBlock
            label="Package"
            value={summary?.packageName ? 1 : 0}
            sublabel={summary?.packageName ?? 'unknown'}
          />
          <StatBlock
            label="Lockfile"
            value={summary?.lockfilePresent ? 1 : 0}
            sublabel={summary?.lockfilePresent ? 'pnpm-lock.yaml present' : 'pnpm-lock.yaml missing'}
          />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Dependency inventory</div>
            <div className="mt-2 grid gap-2">
              {summary?.topDependencies.length ? (
                summary.topDependencies.map((dep) => (
                  <SupplyChainRow key={`${dep.source}:${dep.name}`} name={dep.name} version={dep.version} source={dep.source} />
                ))
              ) : (
                <EmptyState>暂无依赖清单。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Controls</div>
            <div className="mt-2 grid gap-2">
              {summary?.controls.length ? (
                summary.controls.map((control) => (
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
              {gateSummary?.checks.length ? (
                gateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 supply chain gate 数据。</EmptyState>
              )}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Audit"
                value={gateSummary?.auditReady ? 1 : 0}
                sublabel={gateSummary?.auditReady ? 'audit probe passed' : 'audit probe blocked'}
              />
              <StatBlock
                label="Provenance"
                value={gateSummary?.provenanceReady ? 1 : 0}
                sublabel={gateSummary?.provenanceReady ? 'attested' : 'awaiting attestation'}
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
                value={provenanceSlotSummary?.slotDefined ? 1 : 0}
                sublabel={provenanceSlotSummary?.slotDefined ? 'documented' : 'missing'}
              />
              <StatBlock
                label="External attestation"
                value={provenanceSlotSummary?.externalAttestationReady ? 1 : 0}
                sublabel={provenanceSlotSummary?.externalAttestationReady ? 'ready' : 'awaiting attestation'}
              />
            </div>
            <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
              {provenanceSlotSummary?.current ?? 'Provenance slot unavailable'}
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
              {provenanceSlotSummary?.controls.length ? (
                provenanceSlotSummary.controls.map((control) => (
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
  )
}

/* ═══════════════════════════════════════════
   RuntimeBenchmarkFinalBom
   ═══════════════════════════════════════════ */

export function RuntimeBenchmarkFinalBomPanel({ summary }: { summary: RuntimeBenchmarkFinalBomSummary | null }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Runtime benchmark</div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <StatBlock
          label="Catalog entries"
          value={summary?.runtimeCatalogCount ?? 0}
          sublabel="runtime provider catalog"
        />
        <StatBlock
          label="Contract coverage"
          value={summary?.contractCoverageCount ?? 0}
          sublabel="PAAC-157..165"
        />
      </div>
      <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
        {summary?.current ?? 'Runtime benchmark summary unavailable'}
      </div>
    </div>
  )
}

export function FinalBomPanel({ summary }: { summary: RuntimeBenchmarkFinalBomSummary | null }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Final BOM</div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <StatBlock
          label="Ready"
          value={summary?.finalBomReady ? 1 : 0}
          sublabel={summary?.finalBomReady ? 'directory ready' : 'directory incomplete'}
        />
        <StatBlock
          label="Wiring"
          value={summary?.benchmarkWiringReady ? 1 : 0}
          sublabel={summary?.benchmarkWiringReady ? 'wired' : 'pending'}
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
  )
}

/* ═══════════════════════════════════════════
   UsageSummary
   ═══════════════════════════════════════════ */

export function UsageSummaryPanel({ summary }: { summary: UsageSummary | null }) {
  return (
    <>
      <div className="grid gap-3 rounded-2xl border bg-background p-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <StatBlock label="Today tokens" value={summary?.today.totalTokens ?? 0} sublabel="/ today" />
          <StatBlock label="Week tokens" value={summary?.week.totalTokens ?? 0} sublabel="/ this week" />
          <StatBlock label="All-time tokens" value={summary?.allTime.totalTokens ?? 0} sublabel="/ all time" />
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <StatBlock
            label="Today runs"
            value={summary?.today.runs ?? 0}
            sublabel={`${summary?.today.inputTokens ?? 0} in / ${summary?.today.outputTokens ?? 0} out`}
          />
          <StatBlock
            label="Week runs"
            value={summary?.week.runs ?? 0}
            sublabel={`${summary?.week.cacheReadTokens ?? 0} cache read`}
          />
          <StatBlock
            label="All-time runs"
            value={summary?.allTime.runs ?? 0}
            sublabel={`${summary?.allTime.cacheCreationTokens ?? 0} cache create`}
          />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Top agents</div>
            <div className="mt-2 grid gap-2">
              {summary?.byAgent.slice(0, 4).length ? (
                summary!.byAgent.slice(0, 4).map((item) => (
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
              {summary?.byModel.slice(0, 4).length ? (
                summary!.byModel.slice(0, 4).map((item) => (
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
              <div className="mt-1 text-sm text-muted-foreground">Use this list to jump into /audit when a conversation starts dominating usage.</div>
            </div>
            <Link href="/audit" className="rounded-md border px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground">
              Open audit
            </Link>
          </div>
          <div className="mt-3 grid gap-2">
            {summary?.topConversations.slice(0, 4).length ? (
              summary!.topConversations.slice(0, 4).map((item) => (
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
      </div>
    </>
  )
}

/* ═══════════════════════════════════════════
   PaacComposeGate
   ═══════════════════════════════════════════ */

export function PaacComposeGatePanel({ summary }: { summary: PaacComposeGateSummary | null }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rounded-xl border bg-card p-3">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Local compose gate</div>
        <div className="mt-2 grid gap-2">
          {summary?.checks.length ? (
            summary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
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
            value={summary?.configReady ? 1 : 0}
            sublabel={summary?.configReady ? 'docker compose config passes' : 'compose config blocked'}
          />
          <StatBlock
            label="Daemon ready"
            value={summary?.daemonReady ? 1 : 0}
            sublabel={summary?.daemonReady ? 'daemon reachable' : 'daemon unavailable'}
          />
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════
   PaacPostgresqlBootstrapGate
   ═══════════════════════════════════════════ */

export function PaacPostgresqlBootstrapGatePanel({ summary }: { summary: PaacPostgresqlBootstrapGateSummary | null }) {
  return (
    <>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-3">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">PostgreSQL bootstrap gate</div>
          <div className="mt-2 grid gap-2">
            {summary?.checks.length ? (
              summary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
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
              value={summary?.sqliteFirst ? 1 : 0}
              sublabel={summary?.sqliteFirst ? 'current default' : 'not detected'}
            />
            <StatBlock
              label="Bootstrap plan"
              value={summary?.bootstrapPathDefined ? 1 : 0}
              sublabel={summary?.bootstrapPathDefined ? 'documented' : 'missing'}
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
    </>
  )
}

/* ═══════════════════════════════════════════
   Observability
   ═══════════════════════════════════════════ */

export function ObservabilityPanel({
  summary,
  gateSummary,
}: {
  summary: ObservabilitySummary | null
  gateSummary: ObservabilityGateSummary | null
}) {
  return (
    <Panel
      icon={<Activity className="size-4 text-muted-foreground" />}
      title="Observability baseline"
      description="Track OTel configuration, audit freshness, project event freshness, and the SLOs that matter for this local control surface."
    >
      <div className="grid gap-3 rounded-2xl border bg-background p-4">
        <div className="grid gap-2 sm:grid-cols-4">
          <StatBlock label="Uptime" value={summary?.uptimeSeconds ?? 0} sublabel="/ seconds" />
          <StatBlock label="Audit events" value={summary?.taskEvents.total ?? 0} sublabel="/ events" />
          <StatBlock label="Usage coverage" value={summary?.agentRuns.usageCoveragePercent ?? 0} sublabel="/ percent" />
          <StatBlock label="OTel" value={summary?.otelConfigured ? 1 : 0} sublabel={summary?.otelConfigured ? 'configured' : 'not configured'} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <StatBlock
            label="Platform"
            value={summary?.platform ? 1 : 0}
            sublabel={summary?.platform ?? 'unknown'}
          />
          <StatBlock
            label="DB health"
            value={summary?.dbHealthy ? 1 : 0}
            sublabel={summary?.dbHealthy ? 'read path healthy' : 'read path degraded'}
          />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OTel config</div>
            <div className="mt-2 grid gap-2 text-xs text-muted-foreground">
              <TraceRow
                label="Exporter endpoint"
                value={summary?.otelEndpoint ?? 'unset'}
                meta={summary?.otelConfigured ? 'configured' : 'not configured'}
              />
              <TraceRow
                label="Service name"
                value={summary?.otelServiceName ?? 'unset'}
                meta={summary?.otelConfigured ? 'configured' : 'not configured'}
              />
              <TraceRow
                label="Latest task event"
                value={
                  summary?.taskEvents.latestAgeMinutes === null
                    ? 'n/a'
                    : `${summary?.taskEvents.latestAgeMinutes ?? 0}m ago`
                }
                meta={
                  summary?.taskEvents.latestCreatedAt
                    ? new Date(summary.taskEvents.latestCreatedAt).toLocaleString()
                    : 'no task events'
                }
              />
              <TraceRow
                label="Latest project event"
                value={
                  summary?.projectEvents.latestAgeMinutes === null
                    ? 'n/a'
                    : `${summary?.projectEvents.latestAgeMinutes ?? 0}m ago`
                }
                meta={
                  summary?.projectEvents.latestCreatedAt
                    ? new Date(summary.projectEvents.latestCreatedAt).toLocaleString()
                    : 'no project events'
                }
              />
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">SLOs</div>
            <div className="mt-2 grid gap-2">
              {summary?.slo.length ? (
                summary.slo.map((item) => <SloRow key={item.id} slo={item} />)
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
              {gateSummary?.checks.length ? (
                gateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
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
                value={gateSummary?.passedSignals ?? 0}
                sublabel={`/ ${gateSummary?.totalSignals ?? 0} signals`}
              />
              <StatBlock
                label="Failed"
                value={gateSummary?.failedSignals ?? 0}
                sublabel={gateSummary?.otelConfigured ? 'OTel config present' : 'OTel config missing'}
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
  )
}

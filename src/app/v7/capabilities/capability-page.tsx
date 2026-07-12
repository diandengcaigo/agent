import { desc } from 'drizzle-orm'
import { notFound } from 'next/navigation'

import { V7_FEATURE_CATALOG, V7_FEATURES } from '@/config/v7-features'
import { db, schema } from '@/db/client'
import { loadAutoRouterSnapshot } from '@/server/auto-router-service'
import { loadGlobalEventFabricSnapshot } from '@/server/global-event-fabric-service'
import { listAgentsOrdered } from '@/server/agent-service'
import { loadMultiClusterSnapshot } from '@/server/multi-cluster-service'
import { loadProtocolLabSnapshot } from '@/server/protocol-lab-service'
import { loadSovereignDataSnapshot } from '@/server/sovereign-data-service'
import { loadTrustContractSnapshot } from '@/server/trust-contract-service'
import { loadTrustedMarketplaceSnapshot } from '@/server/trusted-marketplace-service'

import styles from '../v7-decor.module.css'

const CAPABILITY_DETAILS: Record<string, { title: string; bullets: string[]; evidence: string[] }> = {
  'protocol-hub': {
    title: 'Protocol Hub',
    bullets: [
      'A2A / MCP / OpenAPI 的连接发现与版本协商入口。',
      '连接生命周期必须可见、可取消、可追踪。',
      '计划里要求 conformance、错误处理和版本不兼容说明。',
    ],
    evidence: ['Connection list', 'Version negotiation', 'Compatibility errors', 'Docs and tests'],
  },
  'agent-cards': {
    title: 'Agent Cards',
    bullets: [
      '实时展示 Agent 注册表、能力标签、适配器和运行时配置。',
      '用于合作伙伴和联邦场景的最小发现面。',
      '与 builtin seed 和自建 Agent 变更保持同步。',
    ],
    evidence: ['Agent registry', 'Capability tags', 'Adapter config', 'Builtin status'],
  },
  'trust-domains': {
    title: 'Trust Domains',
    bullets: [
      '工作负载身份、凭证轮换、撤销和审计入口。',
      '支撑跨组织执行时的信任域隔离。',
      '必须和 security guide、runbook 一起交付。',
    ],
    evidence: ['Identity issuance', 'Rotation', 'Revocation', 'Audit trail'],
  },
  'trust-contract': {
    title: 'Trust Contract',
    bullets: [
      '按信任域展示可解释策略、用途和过期窗口。',
      '合同冲突、过期和异常需要有明确反馈。',
      '是联邦委派和自动路由的判定基础。',
    ],
    evidence: ['Policy explainability', 'Conflict detection', 'Expiry handling', 'Manual override'],
  },
  'federated-mesh': {
    title: 'Federated Mesh',
    bullets: [
      '跨组织任务委派、路由、熔断、回放和灾备入口。',
      '计划里要求多区域与跨集群能力。',
      '必须能看到失败、重试和恢复路径。',
    ],
    evidence: ['Delegation chain', 'Failover', 'Replay', 'Recovery'],
  },
  'multi-cluster': {
    title: 'Multi-Cluster',
    bullets: [
      '多集群放置、容量、漂移和恢复视图。',
      '支撑 beta.1 阶段的基础设施扩展。',
      '要和部署、运维和回滚文档配套。',
    ],
    evidence: ['Cluster inventory', 'Placement', 'Drift detection', 'Rollback plan'],
  },
  'global-event-fabric': {
    title: 'Global Event Fabric',
    bullets: [
      '统一展示通知、审计和其他事件流的最新状态。',
      '面向跨域任务的统一事件视图。',
      '是联邦运行、追踪和回放的底座。',
    ],
    evidence: ['Notification stream', 'Audit trail', 'Replay history', 'Consumer health'],
  },
  'sovereign-data': {
    title: 'Sovereign Data',
    bullets: [
      '数据驻留、最小化、保留、删除和血缘入口。',
      '计划里把数据主权作为 beta.1 的硬门槛之一。',
      '必须和安全与合规文档绑定。',
    ],
    evidence: ['Residency', 'Retention', 'Deletion proof', 'Lineage records'],
  },
  'protocol-lab': {
    title: 'Protocol Lab',
    bullets: [
      '内部协议实验室和联邦沙箱入口。',
      '只面向内部验证，不进入普通客户主导航。',
      '用于 pre-rfc 和 POC 的隔离实验。',
    ],
    evidence: ['Sandbox access', 'Test vectors', 'Conformance checks', 'No customer exposure'],
  },
  'trusted-marketplace': {
    title: 'Trusted Marketplace',
    bullets: [
      '签名制品、SBOM、认证和撤回入口。',
      '必须和 release manifest、证据链和安全基线一起交付。',
      '计划里明确要求 partner / plugin 的认证能力。',
    ],
    evidence: ['Signature', 'SBOM', 'Certification state', 'Revocation path'],
  },
  'settlement': {
    title: 'Partner Billing',
    bullets: [
      '调用量、账单、结算和争议证据入口。',
      '作为合作伙伴生态和联邦商业化的关键面。',
      '需要和计量、账单和对账流程一起验证。',
    ],
    evidence: ['Usage records', 'Invoices', 'Settlement proofs', 'Dispute trail'],
  },
  'auto-router': {
    title: 'Auto Router',
    bullets: [
      '路由策略、评测、人工覆盖与回退入口。',
      '保持 GA 可关闭，不把自动路由当成强制默认。',
      '必须展示可解释路由决策和安全回退。',
    ],
    evidence: ['Routing policy', 'Evaluation results', 'Manual override', 'Rollback'],
  },
}

type Slug = keyof typeof CAPABILITY_DETAILS

type RuntimeSnapshot =
  | {
      kind: 'connections'
      endpoint: string
      title: string
      total: number
      latest: Record<string, unknown> | null
    }
  | {
      kind: 'agents'
      endpoint: string
      title: string
      total: number
      builtinCount: number
      orchestratorCount: number
      agents: Awaited<ReturnType<typeof listAgentsOrdered>>
    }
  | {
      kind: 'event-fabric'
      endpoint: string
      title: string
      total: number
      streams: Array<{
        name: string
        total: number
        latestSummary: string
        latest: Record<string, unknown> | null
      }>
    }
  | {
      kind: 'trust-contracts'
      endpoint: string
      title: string
      total: number
      expiringSoon: number
      conflicts: number
      contracts: Array<{
        id: string
        trustDomainId: string
        policyName: string
        scope: string
        policyJson: string
        status: string
        expiresAt: number | null
        manualOverrideBy: string | null
        manualOverrideReason: string | null
        conflictNote: string | null
        createdAt: number
        updatedAt: number
        policy: unknown
        expiresInDays: number | null
        trustDomainName: string | null
        trustDomainStatus: string | null
      }>
    }
  | {
      kind: 'trusted-marketplace'
      endpoint: string
      title: string
      total: number
      signed: number
      certified: number
      revoked: number
      entries: Array<{
        id: string
        packageName: string
        publisher: string
        version: string
        artifactDigest: string
        signatureStatus: string
        sbomStatus: string
        certificationStatus: string
        revocationStatus: string
        provenanceRef: string
        notes: string | null
        createdAt: number
        updatedAt: number
        isSigned: boolean
        isCertified: boolean
        isRevoked: boolean
      }>
    }
  | {
      kind: 'sovereign-data'
      endpoint: string
      title: string
      total: number
      residencyLocked: number
      deletionGated: number
      exportBlocked: number
      policies: Array<{
        id: string
        dataDomain: string
        residencyRegion: string
        retentionDays: number
        deletionMode: string
        lineageScope: string
        encryptionProfile: string
        status: string
        notes: string | null
        createdAt: number
        updatedAt: number
        exportAllowedFlag: boolean
        retentionWindowLabel: string
        residencyLabel: string
      }>
    }
  | {
      kind: 'multi-cluster'
      endpoint: string
      title: string
      total: number
      ready: number
      drifted: number
      degraded: number
      sites: Array<{
        id: string
        clusterName: string
        region: string
        provider: string
        namespacePrefix: string
        placementMode: string
        workloadCount: number
        desiredReplicas: number
        currentReplicas: number
        driftStatus: string
        rollbackRevision: string | null
        status: string
        notes: string | null
        createdAt: number
        updatedAt: number
        drifted: boolean
        healthyReplicas: boolean
        placementLabel: string
      }>
    }
  | {
      kind: 'protocol-lab'
      endpoint: string
      title: string
      total: number
      passed: number
      running: number
      blocked: number
      experiments: Array<{
        id: string
        experimentName: string
        protocolFamily: string
        vectorName: string
        sandboxScope: string
        status: string
        conformanceScore: number
        lastRunAt: number | null
        notes: string | null
        createdAt: number
        updatedAt: number
        statusLabel: string
        conformanceBand: string
        runtimeHint: string
      }>
    }
  | {
      kind: 'auto-router'
      endpoint: string
      title: string
      total: number
      active: number
      manual: number
      failed: number
      routes: Array<{
        id: string
        sourceDomainId: string
        targetDomainId: string
        sourceDomainName: string | null
        targetDomainName: string | null
        delegationChain: string
        routingMode: string
        failoverStrategy: string
        status: string
        lastDecision: string | null
        lastError: string | null
        replayCursor: string | null
        createdAt: number
        updatedAt: number
        pathLabel: string
        isAutoEnabled: boolean
        isManualOverride: boolean
        isFailed: boolean
      }>
    }

function parseDelegationChain(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

async function loadRuntimeSnapshot(slug: string) {
  if (slug === 'agent-cards') {
    const agents = await listAgentsOrdered()
    const builtinCount = agents.filter((agent) => agent.isBuiltin).length
    const orchestratorCount = agents.filter((agent) => agent.isOrchestrator).length
    return {
      kind: 'agents',
      endpoint: '/api/agents',
      title: 'Agent Cards runtime',
      total: agents.length,
      builtinCount,
      orchestratorCount,
      agents,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'global-event-fabric') {
    const snapshot = await loadGlobalEventFabricSnapshot()
    return {
      kind: 'event-fabric',
      ...snapshot,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'trust-contract') {
    const snapshot = await loadTrustContractSnapshot()
    return {
      kind: 'trust-contracts',
      ...snapshot,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'trusted-marketplace') {
    const snapshot = await loadTrustedMarketplaceSnapshot()
    return {
      kind: 'trusted-marketplace',
      ...snapshot,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'sovereign-data') {
    const snapshot = await loadSovereignDataSnapshot()
    return {
      kind: 'sovereign-data',
      ...snapshot,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'multi-cluster') {
    const snapshot = await loadMultiClusterSnapshot()
    return {
      kind: 'multi-cluster',
      ...snapshot,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'protocol-lab') {
    const snapshot = await loadProtocolLabSnapshot()
    return {
      kind: 'protocol-lab',
      ...snapshot,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'auto-router') {
    const snapshot = await loadAutoRouterSnapshot()
    return {
      kind: 'auto-router',
      ...snapshot,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'protocol-hub') {
    const connections = await db.query.protocolHubConnections.findMany({
      orderBy: [desc(schema.protocolHubConnections.updatedAt)],
      limit: 5,
    })
    return {
      kind: 'connections',
      endpoint: '/api/v7/protocol-hub',
      title: 'Protocol Hub runtime',
      total: connections.length,
      latest: connections[0] ?? null,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'trust-domains') {
    const domains = await db.query.trustDomains.findMany({
      orderBy: [desc(schema.trustDomains.updatedAt)],
      limit: 5,
    })
    return {
      kind: 'connections',
      endpoint: '/api/v7/trust-domains',
      title: 'Trust Domains runtime',
      total: domains.length,
      latest: domains[0] ?? null,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'federated-mesh') {
    const routes = await db.query.federatedMeshRoutes.findMany({
      orderBy: [desc(schema.federatedMeshRoutes.updatedAt)],
      limit: 5,
    })
    return {
      kind: 'connections',
      endpoint: '/api/v7/federated-mesh',
      title: 'Federated Mesh runtime',
      total: routes.length,
      latest: routes[0]
        ? {
            ...routes[0],
            delegationChain: parseDelegationChain(routes[0].delegationChain),
          }
        : null,
    } satisfies RuntimeSnapshot
  }

  if (slug === 'settlement') {
    const settlements = await db.query.settlementRecords.findMany({
      orderBy: [desc(schema.settlementRecords.updatedAt)],
      limit: 5,
    })
    return {
      kind: 'connections',
      endpoint: '/api/v7/settlement',
      title: 'Settlement runtime',
      total: settlements.length,
      latest: settlements[0] ?? null,
    } satisfies RuntimeSnapshot
  }

  return null
}

export async function V7CapabilityContent({ slug }: { slug: string }) {
  const feature = V7_FEATURE_CATALOG.find((item) => item.slug === slug)
  const detail = CAPABILITY_DETAILS[slug as Slug]

  if (!feature || !detail) {
    notFound()
  }

  const enabled = V7_FEATURES[feature.name]
  const runtime = await loadRuntimeSnapshot(slug)

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#06101c] text-slate-50">
      <div aria-hidden="true" className={`${styles.decorLayer} pointer-events-none absolute inset-0`} />

      <div className="relative mx-auto max-w-6xl px-5 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(9,17,30,.96),rgba(5,10,18,.96))] p-6 shadow-[0_30px_120px_rgba(0,0,0,.35)] lg:p-8">
          <div className="text-xs uppercase tracking-[0.24em] text-slate-400">V7 capability</div>
          <h1 className="mt-2 font-serif text-4xl font-semibold tracking-[-0.04em] text-white sm:text-5xl">{detail.title}</h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">{feature.description}</p>

          <div className="mt-5 flex flex-wrap gap-2">
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs font-semibold text-slate-100">{feature.stage}</span>
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs font-semibold text-slate-100">
            {enabled ? 'ON' : 'OFF'}
            </span>
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs font-semibold text-slate-100">
            {feature.state}
            </span>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <h2 className="font-semibold text-white">Plan summary</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
              {detail.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <h2 className="font-semibold text-white">Evidence checklist</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
              {detail.evidence.map((item) => (
                <li key={item}>{item}</li>
              ))}
              </ul>
            </div>
          </div>

        {runtime ? (
          <div className="mt-6 rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.025))] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-white">{runtime.title}</h2>
                <p className="text-sm text-slate-300">
                  API endpoint: <span className="font-mono">{runtime.endpoint}</span>
                </p>
              </div>
              <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs font-semibold text-slate-100">
                {runtime.total} live record(s)
              </span>
            </div>

            {runtime.kind === 'agents' ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.builtinCount} builtin
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.orchestratorCount} orchestrator
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    API endpoint: <span className="font-mono">{runtime.endpoint}</span>
                  </span>
                </div>

                {runtime.agents.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                    No agents found in the registry.
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {runtime.agents.map((agent) => (
                      <article key={agent.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{agent.avatar}</span>
                              <h3 className="truncate font-semibold text-white">{agent.name}</h3>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">{agent.description}</p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 text-[10px]">
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {agent.isBuiltin ? 'builtin' : 'custom'}
                            </span>
                            {agent.isOrchestrator ? (
                              <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 font-semibold text-amber-100">
                                orchestrator
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {agent.capabilities.map((capability) => (
                            <span
                              key={capability}
                              className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300"
                            >
                              {capability}
                            </span>
                          ))}
                        </div>

                        <dl className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                          <div>
                            <dt className="uppercase tracking-[0.16em] text-slate-400">adapter</dt>
                            <dd className="mt-0.5 font-mono">{agent.adapterName}</dd>
                          </div>
                          <div>
                            <dt className="uppercase tracking-[0.16em] text-slate-400">model</dt>
                            <dd className="mt-0.5 font-mono">
                              {agent.modelProvider ?? 'n/a'}
                              {agent.modelId ? ` / ${agent.modelId}` : ''}
                            </dd>
                          </div>
                          <div className="col-span-2">
                            <dt className="uppercase tracking-[0.16em] text-slate-400">tools</dt>
                            <dd className="mt-0.5 line-clamp-2 font-mono">
                              {agent.toolNames.length > 0 ? agent.toolNames.join(', ') : 'none'}
                            </dd>
                          </div>
                        </dl>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : runtime.kind === 'event-fabric' ? (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 md:grid-cols-2">
                  {runtime.streams.map((stream) => (
                    <article key={stream.name} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-semibold text-white">{stream.name}</h3>
                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-100">
                          {stream.total} events
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-300">{stream.latestSummary}</p>
                      <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
                        {stream.latest ? (
                          <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-6 text-slate-300">
                            {JSON.stringify(stream.latest, null, 2)}
                          </pre>
                        ) : (
                          <p className="text-sm text-slate-300">No records yet.</p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : runtime.kind === 'trust-contracts' ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.expiringSoon} expiring soon
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.conflicts} conflicts
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    API endpoint: <span className="font-mono">{runtime.endpoint}</span>
                  </span>
                </div>

                {runtime.contracts.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                    No trust contracts found.
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {runtime.contracts.map((contract) => (
                      <article key={contract.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="truncate font-semibold text-white">{contract.policyName}</h3>
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-100">
                                {contract.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">
                              {contract.trustDomainName ?? contract.trustDomainId} · {contract.scope}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 text-[10px]">
                            {contract.expiresInDays != null ? (
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                                {contract.expiresInDays} day(s)
                              </span>
                            ) : (
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                                no expiry
                              </span>
                            )}
                            {contract.trustDomainStatus ? (
                              <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 font-semibold text-amber-100">
                                domain {contract.trustDomainStatus}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
                          <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-6 text-slate-300">
                            {JSON.stringify(contract.policy, null, 2)}
                          </pre>
                        </div>

                        <dl className="mt-3 grid gap-2 text-[11px] text-slate-300">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">trustDomainId: {contract.trustDomainId}</span>
                            {contract.manualOverrideBy ? (
                              <span className="rounded bg-white/5 px-2 py-0.5">
                                override: {contract.manualOverrideBy}
                              </span>
                            ) : null}
                          </div>
                          {contract.manualOverrideReason ? (
                            <div>override reason: {contract.manualOverrideReason}</div>
                          ) : null}
                          {contract.conflictNote ? <div>conflict: {contract.conflictNote}</div> : null}
                        </dl>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : runtime.kind === 'trusted-marketplace' ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.signed} signed
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.certified} certified
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.revoked} revoked
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    API endpoint: <span className="font-mono">{runtime.endpoint}</span>
                  </span>
                </div>

                {runtime.entries.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                    No marketplace entries found.
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {runtime.entries.map((entry) => (
                      <article key={entry.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="truncate font-semibold text-white">{entry.packageName}</h3>
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-100">
                                {entry.signatureStatus}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">
                              {entry.publisher} · v{entry.version}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 text-[10px]">
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {entry.sbomStatus}
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {entry.certificationStatus}
                            </span>
                          </div>
                        </div>

                        <dl className="mt-3 grid gap-2 text-[11px] text-slate-300">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">digest: {entry.artifactDigest}</span>
                            <span className="rounded bg-white/5 px-2 py-0.5">provenance: {entry.provenanceRef}</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              revocation: {entry.revocationStatus}
                            </span>
                            {entry.notes ? <span className="rounded bg-white/5 px-2 py-0.5">{entry.notes}</span> : null}
                          </div>
                        </dl>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : runtime.kind === 'sovereign-data' ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.residencyLocked} residency locked
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.deletionGated} deletion gated
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.exportBlocked} export blocked
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    API endpoint: <span className="font-mono">{runtime.endpoint}</span>
                  </span>
                </div>

                {runtime.policies.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                    No sovereign data policies found.
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {runtime.policies.map((policy) => (
                      <article key={policy.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="truncate font-semibold text-white">{policy.dataDomain}</h3>
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-100">
                                {policy.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">{policy.residencyLabel}</p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 text-[10px]">
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {policy.retentionWindowLabel}
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {policy.deletionMode}
                            </span>
                          </div>
                        </div>

                        <dl className="mt-3 grid gap-2 text-[11px] text-slate-300">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              lineage: {policy.lineageScope}
                            </span>
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              export: {policy.exportAllowedFlag ? 'allowed' : 'blocked'}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              encryption: {policy.encryptionProfile}
                            </span>
                            {policy.notes ? <span className="rounded bg-white/5 px-2 py-0.5">{policy.notes}</span> : null}
                          </div>
                        </dl>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : runtime.kind === 'multi-cluster' ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.ready} ready
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.drifted} drifted
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.degraded} degraded
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    API endpoint: <span className="font-mono">{runtime.endpoint}</span>
                  </span>
                </div>

                {runtime.sites.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                    No multi-cluster sites found.
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {runtime.sites.map((site) => (
                      <article key={site.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="truncate font-semibold text-white">{site.clusterName}</h3>
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-100">
                                {site.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">{site.placementLabel}</p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 text-[10px]">
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {site.placementMode}
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {site.driftStatus}
                            </span>
                          </div>
                        </div>

                        <dl className="mt-3 grid gap-2 text-[11px] text-slate-300">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">namespace: {site.namespacePrefix}</span>
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              workload(s): {site.workloadCount}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              replicas: {site.currentReplicas}/{site.desiredReplicas}
                            </span>
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              rollback: {site.rollbackRevision ?? 'n/a'}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              health: {site.healthyReplicas ? 'ready' : 'lagging'}
                            </span>
                            {site.drifted ? <span className="rounded bg-white/5 px-2 py-0.5">drift detected</span> : null}
                            {site.notes ? <span className="rounded bg-white/5 px-2 py-0.5">{site.notes}</span> : null}
                          </div>
                        </dl>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : runtime.kind === 'protocol-lab' ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.total} live record(s)
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.passed} passed
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.running} running
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.blocked} blocked
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    API endpoint: <span className="font-mono">{runtime.endpoint}</span>
                  </span>
                </div>

                {runtime.experiments.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                    No protocol lab experiments found.
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {runtime.experiments.map((experiment) => (
                      <article key={experiment.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="truncate font-semibold text-white">{experiment.experimentName}</h3>
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-100">
                                {experiment.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">{experiment.runtimeHint}</p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 text-[10px]">
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {experiment.statusLabel}
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {experiment.conformanceBand}
                            </span>
                          </div>
                        </div>

                        <dl className="mt-3 grid gap-2 text-[11px] text-slate-300">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">scope: {experiment.sandboxScope}</span>
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              conformance: {experiment.conformanceScore}%
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              vector: {experiment.vectorName}
                            </span>
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              last run: {experiment.lastRunAt ?? 'n/a'}
                            </span>
                          </div>
                          {experiment.notes ? <div>{experiment.notes}</div> : null}
                        </dl>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : runtime.kind === 'auto-router' ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.total} live record(s)
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.active} active
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.manual} manual
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    {runtime.failed} failed
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 font-semibold text-slate-100">
                    API endpoint: <span className="font-mono">{runtime.endpoint}</span>
                  </span>
                </div>

                {runtime.routes.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                    No auto-router routes found.
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {runtime.routes.map((route) => (
                      <article key={route.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="truncate font-semibold text-white">{route.pathLabel}</h3>
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-100">
                                {route.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">
                              {route.routingMode} · {route.failoverStrategy}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 text-[10px]">
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {route.isAutoEnabled ? 'auto-enabled' : 'disabled'}
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-semibold text-slate-100">
                              {route.isManualOverride ? 'manual override' : 'policy-driven'}
                            </span>
                          </div>
                        </div>

                        <dl className="mt-3 grid gap-2 text-[11px] text-slate-300">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">source: {route.sourceDomainName ?? route.sourceDomainId}</span>
                            <span className="rounded bg-white/5 px-2 py-0.5">target: {route.targetDomainName ?? route.targetDomainId}</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              decision: {route.lastDecision ?? 'no decision'}
                            </span>
                            <span className="rounded bg-white/5 px-2 py-0.5">
                              replay: {route.replayCursor ?? 'n/a'}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {route.lastError ? <span className="rounded bg-white/5 px-2 py-0.5">{route.lastError}</span> : null}
                            {route.isFailed ? <span className="rounded bg-white/5 px-2 py-0.5">rollback ready</span> : null}
                          </div>
                        </dl>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
                {runtime.latest ? (
                  <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-6 text-slate-300">
                    {JSON.stringify(runtime.latest, null, 2)}
                  </pre>
                ) : (
                  <p className="text-slate-300">
                    No runtime records yet. Create one through the API to activate the surface.
                  </p>
                )}
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-6 rounded-2xl border border-dashed border-white/10 bg-white/5 p-4 text-sm text-slate-300">
          Env flag: <span className="font-mono">{feature.env}</span>
        </div>
        </div>
      </div>
    </div>
  )
}

import { notFound } from 'next/navigation'

import { V7_FEATURE_CATALOG, V7_FEATURES } from '@/config/v7-features'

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
      '远程 Agent 的能力、身份、SLA 和认证信息入口。',
      '用于合作伙伴和联邦场景的最小发现面。',
      '需要和 trust domain 以及 routing 入口一起验证。',
    ],
    evidence: ['Capabilities', 'Identity metadata', 'SLA labels', 'Certification states'],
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
      '用途、地域、权限和 SLA 的可解释策略入口。',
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
      '事件流、消费者、DLQ、Replay 与告警入口。',
      '面向跨域任务的统一事件视图。',
      '是联邦运行和审计追溯的底座。',
    ],
    evidence: ['Stream health', 'Consumer lag', 'DLQ', 'Replay history'],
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

export default async function V7CapabilityPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const feature = V7_FEATURE_CATALOG.find((item) => item.slug === slug)
  const detail = CAPABILITY_DETAILS[slug as Slug]

  if (!feature || !detail) {
    notFound()
  }

  const enabled = V7_FEATURES[feature.name]

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">V7 capability</div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{detail.title}</h1>
        <p className="mt-3 text-muted-foreground">{feature.description}</p>

        <div className="mt-5 flex flex-wrap gap-2">
          <span className="rounded-full border px-3 py-1 text-xs font-semibold">{feature.stage}</span>
          <span className="rounded-full border px-3 py-1 text-xs font-semibold">
            {enabled ? 'ON' : 'OFF'}
          </span>
          <span className="rounded-full border px-3 py-1 text-xs font-semibold">
            {feature.state}
          </span>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border p-4">
            <h2 className="font-semibold">Plan summary</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              {detail.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border p-4">
            <h2 className="font-semibold">Evidence checklist</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              {detail.evidence.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          Env flag: <span className="font-mono">{feature.env}</span>
        </div>
      </div>
    </div>
  )
}

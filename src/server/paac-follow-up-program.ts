export type FollowUpTrackStatus = 'warn'

export interface PaacFollowUpTrack {
  id: string
  title: string
  description: string
  nextAction: string
  trigger: string
  status: FollowUpTrackStatus
  evidence: string[]
}

export interface PaacFollowUpProgram {
  generatedAt: string
  status: FollowUpTrackStatus
  current: string
  tracks: PaacFollowUpTrack[]
  controls: string[]
  evidence: string[]
}

export function getPaacFollowUpProgram(): PaacFollowUpProgram {
  const tracks: PaacFollowUpTrack[] = [
    {
      id: 'runtime-wiring',
      title: '外部 runtime wiring 试点',
      description:
        'LangGraph / OpenAI Agents SDK / A2A / CrewAI / AgentScope / Dify / Flowise / LlamaIndex 目前主要是标准化边界，后续如果要验证真实接入与路由行为，需要独立 wiring 线。',
      nextAction: '先选 1 个最小试点，写 wiring checklist 和 trial gate，再补一条最小接入证据。',
      trigger: '当要验证真实 provider/runtime 联通、adapter 行为或迁移成本时',
      status: 'warn',
      evidence: ['docs/paac-follow-up-watchlist.md', 'docs/paac-runtime-wiring-trial.md'],
    },
    {
      id: 'control-plane-wiring',
      title: '外部 policy / identity / secret / webhook wiring',
      description:
        'OpenFGA / OPA、SPIRE、OpenBao / ESO、APISIX / Svix 目前仍以本地基线和边界文档为主。',
      nextAction: '先拆成 policy、identity、secret、webhook 四个独立试点，分别补边界、迁移条件和回滚口径。',
      trigger: '当要把本地控制面迁移到外部控制面时',
      status: 'warn',
      evidence: ['docs/paac-follow-up-watchlist.md'],
    },
    {
      id: 'provider-smoke-coverage',
      title: '更广 provider smoke 覆盖',
      description: '当前正式 provider gate 已满足，但其他 provider 的 smoke 仍可作为扩展观察项。',
      nextAction: '补 provider smoke matrix，明确 OpenAI / Anthropic / OpenAI-compatible 之外的覆盖顺序和缺口。',
      trigger: '当新增 provider、出现 prompt drift 或 adapter drift 时',
      status: 'warn',
      evidence: ['docs/paac-follow-up-watchlist.md', 'docs/runbooks/paac-provider-smoke.md', 'e2e/native-real-provider-smoke.spec.ts'],
    },
    {
      id: 'independent-acceptance',
      title: '独立验收 / 资格认定服务',
      description: '企业验收已经有了独立的资格认定入口，但 runner、evidence bundle、qualification status 仍值得继续拆层。',
      nextAction: '把现有 enterprise acceptance 拆成 runner、evidence bundle、qualification status 三层，并把资格结论做成可复用服务。',
      trigger: '当验收需要脱离仓内闭环、成为独立能力时',
      status: 'warn',
      evidence: [
        'docs/paac-follow-up-watchlist.md',
        'src/server/paac-enterprise-acceptance.ts',
        'src/server/paac-delivery-dossier.ts',
        'src/server/paac-qualification-service.ts',
        'docs/paac-qualification-service.md',
      ],
    },
    {
      id: 'staging-evidence',
      title: '外部 staging 证据回路',
      description: '现有手册已固定，但真实外部环境的执行与回写仍应单独留证。',
      nextAction: '为 staging 建单独 evidence 回路，固定结果模板、回写字段和失败分类，并把 loop 输出做成可消费服务。',
      trigger: '当进入正式发布前 staging 或灰度验证时',
      status: 'warn',
      evidence: [
        'docs/paac-follow-up-watchlist.md',
        'docs/runbooks/paac-e3-staging-acceptance.md',
        'docs/runbooks/paac-e3-staging-checklist.md',
        'src/server/paac-staging-evidence-loop.ts',
        'docs/paac-staging-evidence-loop.md',
      ],
    },
    {
      id: 'k8s-rollout',
      title: 'K8s / rollout 扩展',
      description: 'Helm、GitOps、CloudNativePG / Valkey 目前仍以边界与本地基线为主。',
      nextAction: '先补 rollout 资源清单和集群化迁移条件，再考虑 controller / chart / values 的试点入口，并把扩展摘要做成可读服务。',
      trigger: '当部署目标切换到集群化、滚动升级或外部 HA 栈时',
      status: 'warn',
      evidence: [
        'docs/paac-follow-up-watchlist.md',
        'docs/paac-helm-chart.md',
        'docs/paac-gitops-rollouts.md',
        'docs/paac-cloudnativepg-valkey.md',
        'src/server/paac-k8s-rollout-expansion.ts',
        'docs/paac-k8s-rollout-expansion.md',
      ],
    },
  ]

  return {
    generatedAt: '2026-06-30',
    status: 'warn',
    current: 'Follow-up items are tracked as future expansion lines, not current blockers.',
    tracks,
    controls: [
      'Keep current blockers in gap registry and diff ledger.',
      'Move any track into a专题文档 or runtime PR once implementation starts.',
      'Do not mark follow-up tracks complete until they have real trial evidence.',
    ],
    evidence: [
      'docs/paac-follow-up-watchlist.md',
      'docs/paac-follow-up-program.md',
      'src/app/management/paac/page.tsx',
    ],
  }
}

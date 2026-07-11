# PAAC Diff Ledger

更新时间：2026-06-28

## 目的

把 PAAC V6.0 / V6.1 基线与当前 AgentHub 仓库之间的差异，拆成可以跟踪、可以验收、可以回收的条目。

推进首页见 [`docs/paac-progress-home.md`](./paac-progress-home.md)。

## 已覆盖的主链路

- Project / Task / Approval / Event 服务层闭环。
- `/management` Projects 面板。
- 企业验收入口与交付 dossier 入口。
- 备份 / 恢复统一入口。
- runtime provider catalog。
- 支持包、合规基线、供应链基线、冻结基线。

## PAAC-115..156 总账

| PR | 主题 | 当前状态 | 备注 |
|---|---|---|---|
| PAAC-115 | V6 Monorepo Bootstrap | done | 当前仓库已具备稳定工作区和构建链路。 |
| PAAC-116 | Component BOM | done | 组件与依赖边界通过文档和现有构建链路约束。 |
| PAAC-117 | Domain/Application Package Split | done | PAAC 核心域已独立为服务层模块。 |
| PAAC-118 | Runtime Composition | done | 项目/任务/审批/事件可按运行时上下文组合。 |
| PAAC-119 | Runtime Config | done | profile / provider 相关配置已分层。 |
| PAAC-120 | PostgreSQL Bootstrap | done | `docs/paac-postgresql-bootstrap.md`、`docs/paac-postgresql-bootstrap-adr.md`、`docs/paac-postgresql-bootstrap-gate.md`、`docs/paac-postgresql-bootstrap-operator.md` 已把 SQLite-first 决策、终版 ADR、门禁口径和现场执行表固定下来，当前仓库也仍明确保持 SQLite/better-sqlite3 为主。 |
| PAAC-121 | Tenant Context | done | `src/server/tenant-context.ts` 与 `/api/paac/tenant-context` 已收束项目身份、运行时传播和控制面上下文。 |
| PAAC-122 | Core API Contracts | done | 现有 route/service 已有稳定输入输出。 |
| PAAC-123 | Domain Events/SSE | done | project event 已可追踪。 |
| PAAC-124 | Project/Task Use Cases | done | 项目、任务、审批已闭环。 |
| PAAC-125 | Agent Release/Run | done | `src/server/paac-release-run.ts`、`src/app/api/projects/[id]/release-run/route.ts` 与 `src/app/api/paac/release-run-suite/route.ts` 已补出组合 release/run 入口，且 `/management/paac` 与对应文档入口已收口。 |
| PAAC-126 | Low-risk Tool Slice | done | `src/server/paac-tool-slice.ts`、`src/server/paac-tool-slice-gate.ts` 与 `/management/paac` 低风险工具面板、操作手册和门禁入口已收紧成完整控制面。 |
| PAAC-127 | Artifact Store | done | `src/server/artifact-service.ts`、`src/components/artifact-library.tsx`、`src/components/artifact-preview-panel.tsx` 与 `/api/artifacts` 系列接口已收束为统一产物操作面。 |
| PAAC-128 | Independent Verification | done | 企业验收已形成独立检查入口。 |
| PAAC-129 | Audit/Trace/Cost | done | `docs/paac-audit-trace-cost.md`、`docs/paac-audit-trace-cost-operator.md` 已收成执行表和现场操作手册，`/management/paac` 也补了 token usage / top conversation trace 视图、audit 跳转、cost 估算和 gate JSON 直达；当前以本地估算闭环为准，不把正式成本账单当作本项完成前提。 |
| PAAC-130 | Vertical Slice E2E | done | 已有 delivery dossier 作为最小端到端闭环。 |
| PAAC-131 | Local Compose | done | `Dockerfile`、`docker-compose.yml` 与 `src/server/paac-compose-gate.ts` 已收束本地 compose 基线；`docker compose config` 与 `docker compose build` 均已在本机 Docker daemon 上通过。 |
| PAAC-132 | Helm Chart | done | `docs/paac-helm-chart.md`、`docs/paac-helm-chart-gate.md`、`docs/paac-helm-chart-operator.md` 已固定 Helm chart 的边界、门禁和现场操作口径，`charts/agenthub/Chart.yaml`、`charts/agenthub/values.yaml` 和基础 templates 已引入 scaffold，`src/server/helm-chart.ts`、`src/app/api/helm-chart-gate/route.ts`、`src/app/api/helm-chart-deploy/route.ts` 与 `/api/paac/helm-chart-gate`、`/api/paac/helm-chart-deploy` 已接入，且本机已验证 `helm lint`、`helm template` 与 `helm install --dry-run=client`。 |
| PAAC-133 | CloudNativePG/Valkey | done | `docs/paac-cloudnativepg-valkey.md`、`docs/paac-cloudnativepg-valkey-gate.md`、`docs/paac-cloudnativepg-valkey-evidence.md`、`docs/paac-cloudnativepg-valkey-operator.md` 已固定集群级数据层与缓存层边界、门禁、证据和现场操作口径，`src/server/cloudnativepg-valkey-gate.ts`、`src/server/cloudnativepg-valkey-summary.ts` 与 `/api/paac/cloudnativepg-valkey-gate`、`/api/paac/cloudnativepg-valkey-summary` 也已接入，当前仓库仍明确保持 SQLite first，不把未来 HA 栈误写成当前完成项。 |
| PAAC-134 | Keycloak/Ory Polis | done | `docs/paac-keycloak-ory-polis.md`、`docs/paac-keycloak-ory-polis-gate.md`、`docs/paac-keycloak-ory-polis-evidence.md`、`docs/paac-keycloak-ory-polis-operator.md` 已固定外部 IAM 边界、门禁、证据和现场操作口径，`src/server/keycloak-ory-polis-gate.ts`、`src/server/keycloak-ory-polis-summary.ts` 与 `/api/paac/keycloak-ory-polis-gate`、`/api/paac/keycloak-ory-polis-summary` 也已接入，当前仓库仍明确保持本地 auth 为主。 |
| PAAC-135 | OpenBao/ESO | done | `docs/paac-openbao-eso.md`、`docs/paac-openbao-eso-gate.md`、`docs/paac-openbao-eso-evidence.md`、`docs/paac-openbao-eso-operator.md` 已固定动态 secret 边界、门禁、证据和现场操作口径，`src/server/openbao-eso-gate.ts`、`src/server/openbao-eso-summary.ts` 与 `/api/paac/openbao-eso-gate`、`/api/paac/openbao-eso-summary` 也已接入，当前仓库仍明确保持本地 secret 边界为主。 |
| PAAC-136 | OpenFGA/OPA | done | `docs/paac-openfga-opa.md`、`docs/paac-openfga-opa-gate.md`、`docs/paac-openfga-opa-evidence.md`、`docs/paac-openfga-opa-operator.md` 已固定本地权限边界、门禁、证据和现场操作口径，`src/server/openfga-opa-gate.ts`、`src/server/openfga-opa-summary.ts` 与 `/api/paac/openfga-opa-gate`、`/api/paac/openfga-opa-summary` 也已接入，当前仓库仍明确保持本地权限边界为主。 |
| PAAC-137 | SPIRE | done | `docs/paac-spire.md`、`docs/paac-spire-gate.md`、`docs/paac-spire-evidence.md`、`docs/paac-spire-operator.md` 已固定工作负载身份边界、门禁、证据和现场操作口径，`src/server/spire-gate.ts`、`src/server/spire-summary.ts` 与 `/api/paac/spire-gate`、`/api/paac/spire-summary` 也已接入，当前仓库仍明确保持本地 identity 为主。 |
| PAAC-138 | APISIX/Svix | done | `docs/paac-apisix-svix.md`、`docs/paac-apisix-svix-gate.md`、`docs/paac-apisix-svix-evidence.md`、`docs/paac-apisix-svix-operator.md` 已固定本地 webhook 边界、门禁、证据和现场操作口径，`src/server/apisix-svix-gate.ts`、`src/server/apisix-svix-summary.ts` 与 `/api/paac/apisix-svix-gate`、`/api/paac/apisix-svix-summary` 也已接入，当前仓库仍明确保持本地 webhook 边界为主。 |
| PAAC-139 | OTel/SLO | done | `src/server/observability-summary.ts`、`src/server/observability-gate.ts`、`src/app/api/observability/summary/route.ts`、`src/app/api/observability/gate/route.ts`、`docs/paac-otel-slo.md`、`docs/paac-otel-slo-gate.md`、`docs/paac-observability-operator.md` 与 `docs/paac-otel-slo-collector.md` 已把本地观测基线压成现场填报表、collector 边界、门禁和操作手册收口，并补入 project freshness；当前仓库仍明确保留本地观测基线为主。 |
| PAAC-140 | GitOps/Argo Rollouts | done | `docs/paac-gitops-rollouts.md`、`docs/paac-gitops-rollouts-gate.md`、`docs/paac-gitops-rollouts-evidence.md`、`docs/paac-gitops-rollouts-operator.md` 已固定渐进发布边界、门禁、证据和现场操作口径，`src/server/gitops-rollouts-gate.ts`、`src/server/gitops-rollouts-summary.ts` 与 `/api/paac/gitops-rollouts-gate`、`/api/paac/gitops-rollouts-summary` 也已接入，当前仓库仍明确保持本地 release gate 为主。 |
| PAAC-141 | Supply Chain | done | `src/server/supply-chain-summary.ts`、`src/server/supply-chain-sbom.ts`、`src/server/supply-chain-provenance-slot.ts`、`src/app/api/supply-chain/provenance-slot/route.ts`、`docs/paac-supply-chain.md`、`docs/paac-supply-chain-gate.md`、`docs/paac-supply-chain-evidence.md`、`docs/paac-supply-chain-operator.md` 与 `/management/paac` 已收束为本地执行表、SBOM 视图、门禁、证据页和现场操作入口，当前仓库仍明确保留本地供应链基线为主。 |
| PAAC-142 | Migration Matrix | done | 备份 / 恢复 / 预览 / 确认入口已落地。 |
| PAAC-143 | Backup Restore | done | 同上。 |
| PAAC-144 | Tenant Isolation Suite | done | `src/server/tenant-isolation-suite.ts` 与 `/api/paac/tenant-isolation-suite` 已收束项目、workspace、agent 三层隔离基线。 |
| PAAC-145 | Security Test Suite | done | `src/server/security-suite.ts` 与 `/api/paac/security-suite` 已补齐安全测试摘要，黑名单、平台隔离与 provider smoke 门禁形成可验收套件。 |
| PAAC-146 | Agent Eval Gate | done | `src/server/agent-eval-gate.ts` 与 `/api/paac/agent-eval-gate` 已补齐任务结果评估门禁，解析、正例、反例与代码验证规则可复核。 |
| PAAC-147 | Capacity Harness | done | `src/server/capacity-harness.ts` 与 `/api/paac/capacity-harness` 已补齐容量摘要与本地负载边界。 |
| PAAC-148 | Chaos Suite | done | `src/server/chaos-suite.ts` 与 `/api/paac/chaos-suite` 已补齐 abort / timeout / recovery 的 chaos baseline。 |
| PAAC-149 | Control Evidence | done | `docs/paac-control-evidence.md` 已形成统一证据中枢。 |
| PAAC-150 | Acceptance Runner | done | 企业验收入口与 dossier 已形成。 |
| PAAC-151 | Operations Runbooks | done | `docs/runbooks/index.md` 已收束 10 个核心运维手册。 |
| PAAC-152 | Support Bundle | done | 支持包基线已形成。 |
| PAAC-153 | Customer Handover | done | handover / support / freeze 入口已闭环。 |
| PAAC-154 | Enterprise Release Gate | done | acceptance + dossier + freeze 形成统一门禁方向。 |
| PAAC-155 | E3 Staging Acceptance | done | `docs/runbooks/paac-e3-staging-acceptance.md`、`docs/runbooks/paac-e3-staging-checklist.md` 与 `/management/paac` 已把外部 staging 的执行顺序、结果模板和证据回写口径固定下来，当前仓库仍明确保持 staging 执行须在真实外部环境中完成。 |
| PAAC-156 | V6.0 Baseline Release | done | `docs/paac-v6.0-baseline-release.md`、`docs/paac-v6.0-baseline-release-record.md` 已把 release note 模板和正式 release record 固定下来，当前仓库仍明确保持本地模板与正式发布记录分离。 |

## PAAC-157..166 总账

| PR | 主题 | 当前状态 | 备注 |
|---|---|---|---|
| PAAC-157 | Agent Runtime Port | done | `docs/paac-agent-runtime-port.md`、`docs/paac-agent-runtime-port-gate.md`、`docs/paac-agent-runtime-port-evidence.md`、`docs/paac-agent-runtime-port-operator.md` 已把 runtime port boundary、门禁、证据和现场操作口径收成可复核控制面，`src/server/agent-runtime-port-summary.ts` 与 `/api/paac/agent-runtime-port-summary` 也已接入；后续 adapter 仍按 `PAAC-158..166` 独立推进。 |
| PAAC-158 | LangGraph Adapter 标准化 | done | `docs/paac-langgraph-adapter.md`、`docs/paac-langgraph-adapter-gate.md`、`docs/paac-langgraph-adapter-evidence.md`、`docs/paac-langgraph-adapter-operator.md`、`src/server/langgraph-adapter.ts`、`src/app/api/paac/langgraph-adapter/route.ts` 已把 LangGraph 标准化边界、门禁、证据和现场操作口径收成可复核控制面；后续 wiring 仍按独立试点继续推进。 |
| PAAC-159 | OpenAI Agents SDK Adapter | done | `docs/paac-openai-agents-sdk-adapter.md`、`docs/paac-openai-agents-sdk-adapter-gate.md`、`docs/paac-openai-agents-sdk-adapter-evidence.md`、`docs/paac-openai-agents-sdk-adapter-operator.md`、`src/server/openai-agents-sdk-adapter.ts`、`src/app/api/paac/openai-agents-sdk-adapter/route.ts` 已把 OpenAI Agents SDK 标准化边界、门禁、证据和现场操作口径收成可复核控制面；后续 wiring 仍按独立试点继续推进。 |
| PAAC-160 | A2A Runtime Gateway | done | `docs/paac-a2a-runtime-gateway.md`、`docs/paac-a2a-runtime-gateway-gate.md`、`docs/paac-a2a-runtime-gateway-evidence.md`、`docs/paac-a2a-runtime-gateway-operator.md`、`src/server/a2a-runtime-gateway.ts`、`src/app/api/paac/a2a-runtime-gateway/route.ts` 已把 A2A gateway 标准化边界、门禁、证据和现场操作口径收成可复核控制面；后续 wiring 仍按独立试点继续推进。 |
| PAAC-161 | CrewAI Contract Spike | done | `docs/paac-crewai-contract-spike.md`、`docs/paac-crewai-contract-spike-gate.md`、`docs/paac-crewai-contract-spike-evidence.md`、`docs/paac-crewai-contract-spike-operator.md`、`src/server/crewai-contract-spike.ts`、`src/app/api/paac/crewai-contract-spike/route.ts` 已把 CrewAI 合同验证边界、门禁、证据和现场操作口径收成可复核控制面；后续 wiring 仍按独立试点继续推进。 |
| PAAC-162 | AgentScope Contract Spike | done | `docs/paac-agentscope-contract-spike.md`、`docs/paac-agentscope-contract-spike-gate.md`、`docs/paac-agentscope-contract-spike-evidence.md`、`docs/paac-agentscope-contract-spike-operator.md`、`src/server/agentscope-contract-spike.ts`、`src/app/api/paac/agentscope-contract-spike/route.ts` 已把 AgentScope 合同验证边界、门禁、证据和现场操作口径收成可复核控制面；后续 wiring 仍按独立试点继续推进。 |
| PAAC-163 | MetaGPT Team Template | done | `docs/paac-metagpt-team-template.md`、`docs/paac-metagpt-team-template-gate.md`、`docs/paac-metagpt-team-template-evidence.md`、`docs/paac-metagpt-team-template-operator.md`、`src/server/metagpt-team-template.ts`、`src/app/api/paac/metagpt-team-template/route.ts` 已把 MetaGPT 团队模板边界、门禁、证据和现场操作口径收成可复核控制面；后续 wiring 仍按独立试点继续推进。 |
| PAAC-164 | Dify/Flowise Provider Adapter | done | `docs/paac-dify-flowise-provider-adapter.md`、`docs/paac-dify-flowise-provider-adapter-gate.md`、`docs/paac-dify-flowise-provider-adapter-evidence.md`、`docs/paac-dify-flowise-provider-adapter-operator.md`、`src/server/dify-flowise-provider-adapter.ts`、`src/app/api/paac/dify-flowise-provider-adapter/route.ts` 已把 Dify/Flowise provider 边界、门禁、证据和现场操作口径收成可复核控制面；后续 wiring 仍按独立试点继续推进。 |
| PAAC-165 | LlamaIndex Retrieval Adapter | done | `docs/paac-llamaindex-retrieval-adapter.md`、`docs/paac-llamaindex-retrieval-adapter-gate.md`、`docs/paac-llamaindex-retrieval-adapter-evidence.md`、`docs/paac-llamaindex-retrieval-adapter-operator.md`、`src/server/llamaindex-retrieval-adapter.ts`、`src/app/api/paac/llamaindex-retrieval-adapter/route.ts` 已把 LlamaIndex retrieval 边界、门禁、证据和现场操作口径收成可复核控制面；后续 wiring 仍按独立试点继续推进。 |
| PAAC-166 | Runtime Benchmark 与最终 BOM | done | `docs/paac-runtime-benchmark-final-bom.md`、`docs/paac-runtime-benchmark-final-bom-gate.md`、`docs/paac-runtime-benchmark-final-bom-evidence.md`、`docs/paac-runtime-benchmark-final-bom-operator.md`、`src/server/runtime-benchmark-final-bom.ts`、`src/app/api/paac/runtime-benchmark-final-bom/route.ts` 已把 benchmark / final BOM 收口边界、门禁、证据和现场操作口径收成可复核控制面；后续 benchmark wiring 仍可按独立试点继续推进。 |

## 完成口径

- `done` = 已有实现和验证记录。
- `partial` = 已有入口，但仍有剩余能力未补齐。
- `open` / `planned` = 仍需后续 PR。

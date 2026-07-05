# PAAC 推进首页

更新时间：2026-06-28

## 目的

把 PAAC-GAP-001..011 以及相关交付、验收、冻结文档收束到一页，作为后续推进的唯一入口页。

## 使用方式

1. 先打开 [`/management/paac`](/management/paac)，用它跑验收、跑 dossier、看当前项目。
2. 再打开 [`docs/paac-gap-registry.md`](./paac-gap-registry.md)，确认当前执行顺序和状态。
3. 需要边界、责任域、交付或冻结说明时，再进对应专题文档。
4. 如果要继续做新工作，先看“仍需单独保留的专题”，不要直接扩写主入口。

## 主操作区

| 动作 | 入口 | 用途 |
|---|---|---|
| 主控制台 | [`/management/paac`](/management/paac) | 跑 acceptance、dossier、看运行态。 |
| 执行登记册 | [`docs/paac-gap-registry.md`](./paac-gap-registry.md) | 看 `PAAC-GAP-001..011` 的状态和依赖。 |
| 差异总账 | [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md) | 看 `PAAC-115..166` 的开放项。 |
| 证据中枢 | [`docs/paac-control-evidence.md`](./paac-control-evidence.md) | 看验收、发布、支持、冻结的统一证据入口。 |
| Artifact store | [`docs/paac-artifact-store.md`](./paac-artifact-store.md) | 看产物库、版本链、预览、导出和删除收口。 |
| PostgreSQL bootstrap | [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md) | 看 SQLite-first 与未来 PG 切换边界。 |
| PostgreSQL bootstrap ADR | [`docs/paac-postgresql-bootstrap-adr.md`](./paac-postgresql-bootstrap-adr.md) | 看更正式的终版 ADR。 |
| PostgreSQL bootstrap operator | [`docs/paac-postgresql-bootstrap-operator.md`](./paac-postgresql-bootstrap-operator.md) | 看现场执行表和填报模板。 |
| Compose deploy runbook | [`docs/runbooks/paac-compose-deploy.md`](./runbooks/paac-compose-deploy.md) | 看本地 compose 构建 / 启动 / 健康检查。 |
| Tool slice guide | [`docs/paac-tool-slice.md`](./paac-tool-slice.md) | 看低风险工具与受控工具边界。 |
| Observability operator | [`docs/paac-observability-operator.md`](./paac-observability-operator.md) | 看 OTel / SLO 的操作手册。 |
| Observability collector | [`docs/paac-otel-slo-collector.md`](./paac-otel-slo-collector.md) | 看外部 collector 边界和证据要求。 |
| Observability summary | [`/api/observability/summary`](/api/observability/summary) | 看本地观测摘要。 |
| Observability gate | [`docs/paac-otel-slo-gate.md`](./paac-otel-slo-gate.md) | 看 collector 边界和门禁口径。 |
| Observability JSON | [`/api/observability/gate`](/api/observability/gate) | 看本地观测 gate JSON。 |
| Supply chain gate | [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md) | 看 audit / provenance 门禁。 |
| Supply chain operator | [`docs/paac-supply-chain-operator.md`](./paac-supply-chain-operator.md) | 看现场操作手册和外部证据分界。 |
| Supply chain evidence | [`docs/paac-supply-chain-evidence.md`](./paac-supply-chain-evidence.md) | 看供应链证据收口。 |
| Supply chain provenance slot | [`docs/paac-supply-chain-provenance-slot.md`](./paac-supply-chain-provenance-slot.md) | 看 provenance 位点收口。 |
| Supply chain summary | [`/api/supply-chain/summary`](/api/supply-chain/summary) | 看本地供应链摘要。 |
| Agent runtime port | [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md) | 看 runtime port boundary、gate 和 evidence。 |
| Agent runtime port operator | [`docs/paac-agent-runtime-port-operator.md`](./paac-agent-runtime-port-operator.md) | 看 runtime port 的现场操作手册。 |
| Agent runtime port summary | [`/api/paac/agent-runtime-port-summary`](/api/paac/agent-runtime-port-summary) | 看 runtime port 摘要。 |
| LangGraph adapter | [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md) | 看 LangGraph 标准化边界、gate 和 evidence。 |
| LangGraph adapter operator | [`docs/paac-langgraph-adapter-operator.md`](./paac-langgraph-adapter-operator.md) | 看 LangGraph 的现场操作手册。 |
| LangGraph adapter summary | [`/api/paac/langgraph-adapter`](/api/paac/langgraph-adapter) | 看 LangGraph 标准化摘要。 |
| OpenAI Agents SDK adapter | [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md) | 看 OpenAI Agents SDK 标准化边界、gate 和 evidence。 |
| OpenAI Agents SDK adapter operator | [`docs/paac-openai-agents-sdk-adapter-operator.md`](./paac-openai-agents-sdk-adapter-operator.md) | 看 OpenAI SDK 的现场操作手册。 |
| OpenAI Agents SDK summary | [`/api/paac/openai-agents-sdk-adapter`](/api/paac/openai-agents-sdk-adapter) | 看 OpenAI Agents SDK 摘要。 |
| A2A runtime gateway | [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md) | 看 A2A gateway 标准化边界、gate 和 evidence。 |
| A2A runtime gateway operator | [`docs/paac-a2a-runtime-gateway-operator.md`](./paac-a2a-runtime-gateway-operator.md) | 看 A2A 的现场操作手册。 |
| A2A runtime gateway summary | [`/api/paac/a2a-runtime-gateway`](/api/paac/a2a-runtime-gateway) | 看 A2A gateway 摘要。 |
| CrewAI contract spike | [`docs/paac-crewai-contract-spike.md`](./paac-crewai-contract-spike.md) | 看 CrewAI 合同验证边界、gate 和 evidence。 |
| CrewAI contract spike summary | [`/api/paac/crewai-contract-spike`](/api/paac/crewai-contract-spike) | 看 CrewAI 合同摘要。 |
| CrewAI contract spike operator | [`docs/paac-crewai-contract-spike-operator.md`](./paac-crewai-contract-spike-operator.md) | 看 CrewAI 的现场操作手册。 |
| AgentScope contract spike | [`docs/paac-agentscope-contract-spike.md`](./paac-agentscope-contract-spike.md) | 看 AgentScope 合同验证边界、gate 和 evidence。 |
| AgentScope contract spike operator | [`docs/paac-agentscope-contract-spike-operator.md`](./paac-agentscope-contract-spike-operator.md) | 看 AgentScope 的现场操作手册。 |
| AgentScope contract spike summary | [`/api/paac/agentscope-contract-spike`](/api/paac/agentscope-contract-spike) | 看 AgentScope 合同摘要。 |
| MetaGPT team template | [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md) | 看 MetaGPT 团队模板边界、gate 和 evidence。 |
| MetaGPT team template summary | [`/api/paac/metagpt-team-template`](/api/paac/metagpt-team-template) | 看 MetaGPT 团队模板摘要。 |
| MetaGPT team template operator | [`docs/paac-metagpt-team-template-operator.md`](./paac-metagpt-team-template-operator.md) | 看 MetaGPT 的现场操作手册。 |
| Dify/Flowise provider adapter | [`docs/paac-dify-flowise-provider-adapter.md`](./paac-dify-flowise-provider-adapter.md) | 看 Dify/Flowise provider 边界、gate 和 evidence。 |
| Dify/Flowise provider adapter summary | [`/api/paac/dify-flowise-provider-adapter`](/api/paac/dify-flowise-provider-adapter) | 看 Dify/Flowise provider 摘要。 |
| Dify/Flowise provider adapter operator | [`docs/paac-dify-flowise-provider-adapter-operator.md`](./paac-dify-flowise-provider-adapter-operator.md) | 看 Dify/Flowise 的现场操作手册。 |
| LlamaIndex retrieval adapter | [`docs/paac-llamaindex-retrieval-adapter.md`](./paac-llamaindex-retrieval-adapter.md) | 看 LlamaIndex retrieval 边界、gate 和 evidence。 |
| LlamaIndex retrieval adapter summary | [`/api/paac/llamaindex-retrieval-adapter`](/api/paac/llamaindex-retrieval-adapter) | 看 LlamaIndex retrieval 摘要。 |
| LlamaIndex retrieval adapter operator | [`docs/paac-llamaindex-retrieval-adapter-operator.md`](./paac-llamaindex-retrieval-adapter-operator.md) | 看 LlamaIndex 的现场操作手册。 |
| Runtime benchmark / final BOM | [`docs/paac-runtime-benchmark-final-bom.md`](./paac-runtime-benchmark-final-bom.md) | 看 runtime benchmark 与最终 BOM 收口。 |
| Runtime benchmark / final BOM summary | [`/api/paac/runtime-benchmark-final-bom`](/api/paac/runtime-benchmark-final-bom) | 看 runtime benchmark / final BOM 摘要。 |
| Runtime benchmark / final BOM operator | [`docs/paac-runtime-benchmark-final-bom-operator.md`](./paac-runtime-benchmark-final-bom-operator.md) | 看 runtime benchmark 的现场操作手册。 |
| 安全测试套件 | [`docs/paac-security-test-suite.md`](./paac-security-test-suite.md) | 看安全边界、平台隔离与 smoke 门禁。 |
| OpenFGA / OPA boundary | [`docs/paac-openfga-opa.md`](./paac-openfga-opa.md) | 看本地权限边界与 policy engine 非目标。 |
| OpenFGA / OPA operator | [`docs/paac-openfga-opa-operator.md`](./paac-openfga-opa-operator.md) | 看现场操作手册和升级条件。 |
| OpenFGA / OPA summary | [`/api/paac/openfga-opa-summary`](/api/paac/openfga-opa-summary) | 看 policy plan 摘要。 |
| OpenFGA / OPA gate | [`docs/paac-openfga-opa-gate.md`](./paac-openfga-opa-gate.md) | 看现有边界门禁与执行顺序。 |
| OpenFGA / OPA JSON | [`/api/paac/openfga-opa-gate`](/api/paac/openfga-opa-gate) | 看本地权限 gate JSON。 |
| OpenFGA / OPA evidence | [`docs/paac-openfga-opa-evidence.md`](./paac-openfga-opa-evidence.md) | 看权限边界证据收口。 |
| OpenFGA / OPA policy inputs | [`docs/paac-openfga-opa-policy-inputs.md`](./paac-openfga-opa-policy-inputs.md) | 看未来 policy engine 的输入收口。 |
| APISIX / Svix boundary | [`docs/paac-apisix-svix.md`](./paac-apisix-svix.md) | 看本地 webhook 边界与 gateway 非目标。 |
| APISIX / Svix operator | [`docs/paac-apisix-svix-operator.md`](./paac-apisix-svix-operator.md) | 看现场操作手册和升级条件。 |
| APISIX / Svix summary | [`/api/paac/apisix-svix-summary`](/api/paac/apisix-svix-summary) | 看 webhook 计划摘要。 |
| APISIX / Svix gate | [`docs/paac-apisix-svix-gate.md`](./paac-apisix-svix-gate.md) | 看 webhook 门禁与执行顺序。 |
| APISIX / Svix JSON | [`/api/paac/apisix-svix-gate`](/api/paac/apisix-svix-gate) | 看 webhook gate JSON。 |
| APISIX / Svix evidence | [`docs/paac-apisix-svix-evidence.md`](./paac-apisix-svix-evidence.md) | 看 webhook 证据收口。 |
| Tenant context | [`docs/paac-tenant-context.md`](./paac-tenant-context.md) | 看项目身份、运行时传播和 active project 上下文。 |
| 租户隔离套件 | [`docs/paac-tenant-isolation-suite.md`](./paac-tenant-isolation-suite.md) | 看 project、workspace、agent 三层隔离基线。 |
| Agent release run | [`docs/paac-agent-release-run.md`](./paac-agent-release-run.md) | 看 release composition、runtime identity 和 release note 模板。 |
| Agent eval gate | [`docs/paac-agent-eval-gate.md`](./paac-agent-eval-gate.md) | 看任务结果评估、正例和反例。 |
| Capacity harness | [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md) | 看当前数据规模与负载边界。 |
| Chaos suite | [`docs/paac-chaos-suite.md`](./paac-chaos-suite.md) | 看 abort、timeout 和 recovery 边界。 |
| Runbooks 目录 | [`docs/runbooks/index.md`](./runbooks/index.md) | 看 10 个核心运维手册。 |
| E3 staging acceptance | [`docs/runbooks/paac-e3-staging-acceptance.md`](./runbooks/paac-e3-staging-acceptance.md) | 看外部 staging 的执行顺序。 |
| E3 staging checklist | [`docs/runbooks/paac-e3-staging-checklist.md`](./runbooks/paac-e3-staging-checklist.md) | 看现场填报模板。 |
| 基线发布 | [`docs/paac-v6.0-baseline-release.md`](./paac-v6.0-baseline-release.md) | 看 V6.0 基线发布清单。 |
| V6.0 release note | [`docs/paac-v6.0-baseline-release.md`](./paac-v6.0-baseline-release.md) | 看正式 release note 模板。 |
| V6.0 release record | [`docs/paac-v6.0-baseline-release-record.md`](./paac-v6.0-baseline-release-record.md) | 看正式 release 记录页。 |
| PAAC closeout summary | [`docs/validation/paac-gap-closeout-summary-2026-06-29.md`](./validation/paac-gap-closeout-summary-2026-06-29.md) | 看这轮总账收口和一致性回扫。 |
| Helm chart boundary | [`docs/paac-helm-chart.md`](./paac-helm-chart.md) | 看 Helm chart 非目标与未来边界。 |
| Helm chart operator | [`docs/paac-helm-chart-operator.md`](./paac-helm-chart-operator.md) | 看现场操作手册和 chart 化条件。 |
| Helm chart gate | [`docs/paac-helm-chart-gate.md`](./paac-helm-chart-gate.md) | 看 chart 引入门禁。 |
| Helm chart JSON | [`/api/paac/helm-chart-gate`](/api/paac/helm-chart-gate) | 看 chart scaffold、render 和 deploy gate JSON。 |
| Helm chart deploy JSON | [`/api/paac/helm-chart-deploy`](/api/paac/helm-chart-deploy) | 看 chart deploy readiness JSON。 |
| GitOps boundary | [`docs/paac-gitops-rollouts.md`](./paac-gitops-rollouts.md) | 看渐进发布非目标与未来边界。 |
| GitOps operator | [`docs/paac-gitops-rollouts-operator.md`](./paac-gitops-rollouts-operator.md) | 看现场发布手册和升级条件。 |
| GitOps summary | [`/api/paac/gitops-rollouts-summary`](/api/paac/gitops-rollouts-summary) | 看渐进发布计划摘要。 |
| GitOps gate | [`docs/paac-gitops-rollouts-gate.md`](./paac-gitops-rollouts-gate.md) | 看 GitOps / Argo Rollouts 门禁。 |
| GitOps JSON | [`/api/paac/gitops-rollouts-gate`](/api/paac/gitops-rollouts-gate) | 看 GitOps / Argo Rollouts gate JSON。 |
| GitOps evidence | [`docs/paac-gitops-rollouts-evidence.md`](./paac-gitops-rollouts-evidence.md) | 看渐进发布证据收口。 |
| CloudNativePG / Valkey boundary | [`docs/paac-cloudnativepg-valkey.md`](./paac-cloudnativepg-valkey.md) | 看集群级数据层非目标与未来边界。 |
| CloudNativePG / Valkey operator | [`docs/paac-cloudnativepg-valkey-operator.md`](./paac-cloudnativepg-valkey-operator.md) | 看现场操作手册和集群化条件。 |
| CloudNativePG / Valkey summary | [`/api/paac/cloudnativepg-valkey-summary`](/api/paac/cloudnativepg-valkey-summary) | 看集群级计划摘要。 |
| CloudNativePG / Valkey gate | [`docs/paac-cloudnativepg-valkey-gate.md`](./paac-cloudnativepg-valkey-gate.md) | 看数据层 / 缓存层门禁。 |
| CloudNativePG / Valkey evidence | [`docs/paac-cloudnativepg-valkey-evidence.md`](./paac-cloudnativepg-valkey-evidence.md) | 看数据层 / 缓存层证据收口。 |
| Keycloak / Ory Polis boundary | [`docs/paac-keycloak-ory-polis.md`](./paac-keycloak-ory-polis.md) | 看外部 IAM 非目标与未来边界。 |
| Keycloak / Ory Polis operator | [`docs/paac-keycloak-ory-polis-operator.md`](./paac-keycloak-ory-polis-operator.md) | 看现场操作手册和迁移条件。 |
| Keycloak / Ory Polis summary | [`/api/paac/keycloak-ory-polis-summary`](/api/paac/keycloak-ory-polis-summary) | 看 IAM 计划摘要。 |
| Keycloak / Ory Polis gate | [`docs/paac-keycloak-ory-polis-gate.md`](./paac-keycloak-ory-polis-gate.md) | 看外部 IAM 门禁。 |
| Keycloak / Ory Polis JSON | [`/api/paac/keycloak-ory-polis-gate`](/api/paac/keycloak-ory-polis-gate) | 看外部 IAM gate JSON。 |
| Keycloak / Ory Polis evidence | [`docs/paac-keycloak-ory-polis-evidence.md`](./paac-keycloak-ory-polis-evidence.md) | 看外部 IAM 证据收口。 |
| OpenBao / ESO boundary | [`docs/paac-openbao-eso.md`](./paac-openbao-eso.md) | 看动态 secret 非目标与未来边界。 |
| OpenBao / ESO operator | [`docs/paac-openbao-eso-operator.md`](./paac-openbao-eso-operator.md) | 看现场操作手册和迁移条件。 |
| OpenBao / ESO summary | [`/api/paac/openbao-eso-summary`](/api/paac/openbao-eso-summary) | 看动态 secret 计划摘要。 |
| OpenBao / ESO gate | [`docs/paac-openbao-eso-gate.md`](./paac-openbao-eso-gate.md) | 看动态 secret 门禁。 |
| OpenBao / ESO JSON | [`/api/paac/openbao-eso-gate`](/api/paac/openbao-eso-gate) | 看动态 secret gate JSON。 |
| OpenBao / ESO evidence | [`docs/paac-openbao-eso-evidence.md`](./paac-openbao-eso-evidence.md) | 看动态 secret 证据收口。 |
| SPIRE boundary | [`docs/paac-spire.md`](./paac-spire.md) | 看工作负载身份非目标与未来边界。 |
| SPIRE operator | [`docs/paac-spire-operator.md`](./paac-spire-operator.md) | 看现场操作手册和上线条件。 |
| SPIRE summary | [`/api/paac/spire-summary`](/api/paac/spire-summary) | 看工作负载身份计划摘要。 |
| SPIRE gate | [`docs/paac-spire-gate.md`](./paac-spire-gate.md) | 看工作负载身份门禁。 |
| SPIRE JSON | [`/api/paac/spire-gate`](/api/paac/spire-gate) | 看工作负载身份 gate JSON。 |
| SPIRE evidence | [`docs/paac-spire-evidence.md`](./paac-spire-evidence.md) | 看工作负载身份证据收口。 |
| 边界锁定 | [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md) | 看当前承诺和不承诺。 |
| 责任域 | [`docs/paac-raci.md`](./paac-raci.md) | 看 Ownership / RACI。 |
| 支持包 | [`docs/paac-support-pack.md`](./paac-support-pack.md) | 看交付、支持和恢复入口。 |
| 冻结基线 | [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md) | 看 V6.1 冻结规则。 |

## 当前已收口

| 组别 | 状态 | 入口 |
|---|---|---|
| 总账 | 已完成 | [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md) |
| 证据中枢 | 已完成 | [`docs/paac-control-evidence.md`](./paac-control-evidence.md) |
| Artifact store | 已完成 | [`docs/paac-artifact-store.md`](./paac-artifact-store.md) |
| PostgreSQL bootstrap | 已完成 | [`docs/paac-postgresql-bootstrap-gate.md`](./paac-postgresql-bootstrap-gate.md) |
| PostgreSQL bootstrap ADR | 已完成 | [`docs/paac-postgresql-bootstrap-adr.md`](./paac-postgresql-bootstrap-adr.md) |
| PostgreSQL bootstrap operator | 已完成 | [`docs/paac-postgresql-bootstrap-operator.md`](./paac-postgresql-bootstrap-operator.md) |
| Compose deploy runbook | 已完成 | [`docs/runbooks/paac-compose-deploy.md`](./runbooks/paac-compose-deploy.md) |
| Tool slice guide | 已完成 | [`docs/paac-tool-slice.md`](./paac-tool-slice.md) |
| Observability operator | 已完成 | [`docs/paac-observability-operator.md`](./paac-observability-operator.md) |
| Observability collector | 已完成 | [`docs/paac-otel-slo-collector.md`](./paac-otel-slo-collector.md) |
| Observability summary | 已完成 | [`/api/observability/summary`](/api/observability/summary) |
| Supply chain gate | 已完成 | [`docs/paac-supply-chain-gate.md`](./paac-supply-chain-gate.md) |
| Supply chain operator | 已完成 | [`docs/paac-supply-chain-operator.md`](./paac-supply-chain-operator.md) |
| Supply chain evidence | 已完成 | [`docs/paac-supply-chain-evidence.md`](./paac-supply-chain-evidence.md) |
| Agent runtime port summary | 已完成 | [`/api/paac/agent-runtime-port-summary`](/api/paac/agent-runtime-port-summary) |
| LangGraph adapter summary | 已完成 | [`/api/paac/langgraph-adapter`](/api/paac/langgraph-adapter) |
| OpenFGA / OPA evidence | 已完成 | [`docs/paac-openfga-opa-evidence.md`](./paac-openfga-opa-evidence.md) |
| OpenFGA / OPA operator | 已完成 | [`docs/paac-openfga-opa-operator.md`](./paac-openfga-opa-operator.md) |
| OpenFGA / OPA summary | 已完成 | [`/api/paac/openfga-opa-summary`](/api/paac/openfga-opa-summary) |
| APISIX / Svix evidence | 已完成 | [`docs/paac-apisix-svix-evidence.md`](./paac-apisix-svix-evidence.md) |
| APISIX / Svix operator | 已完成 | [`docs/paac-apisix-svix-operator.md`](./paac-apisix-svix-operator.md) |
| APISIX / Svix summary | 已完成 | [`/api/paac/apisix-svix-summary`](/api/paac/apisix-svix-summary) |
| Runbooks 目录 | 已完成 | [`docs/runbooks/index.md`](./runbooks/index.md) |
| E3 staging acceptance | 已完成 | [`docs/runbooks/paac-e3-staging-acceptance.md`](./runbooks/paac-e3-staging-acceptance.md) |
| E3 staging checklist | 已完成 | [`docs/runbooks/paac-e3-staging-checklist.md`](./runbooks/paac-e3-staging-checklist.md) |
| 基线发布 | 已完成 | [`docs/paac-v6.0-baseline-release.md`](./paac-v6.0-baseline-release.md) |
| V6.0 release note | 已完成 | [`docs/paac-v6.0-baseline-release.md`](./paac-v6.0-baseline-release.md) |
| V6.0 release record | 已完成 | [`docs/paac-v6.0-baseline-release-record.md`](./paac-v6.0-baseline-release-record.md) |
| PAAC closeout summary | 已完成 | [`docs/validation/paac-gap-closeout-summary-2026-06-29.md`](./validation/paac-gap-closeout-summary-2026-06-29.md) |
| Helm chart boundary | 已完成 | [`docs/paac-helm-chart.md`](./paac-helm-chart.md) |
| Helm chart operator | 已完成 | [`docs/paac-helm-chart-operator.md`](./paac-helm-chart-operator.md) |
| Helm chart gate | 已完成 | [`docs/paac-helm-chart-gate.md`](./paac-helm-chart-gate.md) |
| Helm chart deploy JSON | 已完成 | [`/api/paac/helm-chart-deploy`](/api/paac/helm-chart-deploy) |
| GitOps boundary | 已完成 | [`docs/paac-gitops-rollouts.md`](./paac-gitops-rollouts.md) |
| GitOps operator | 已完成 | [`docs/paac-gitops-rollouts-operator.md`](./paac-gitops-rollouts-operator.md) |
| GitOps summary | 已完成 | [`/api/paac/gitops-rollouts-summary`](/api/paac/gitops-rollouts-summary) |
| GitOps gate | 已完成 | [`docs/paac-gitops-rollouts-gate.md`](./paac-gitops-rollouts-gate.md) |
| GitOps JSON | 已完成 | [`/api/paac/gitops-rollouts-gate`](/api/paac/gitops-rollouts-gate) |
| GitOps evidence | 已完成 | [`docs/paac-gitops-rollouts-evidence.md`](./paac-gitops-rollouts-evidence.md) |
| CloudNativePG / Valkey boundary | 已完成 | [`docs/paac-cloudnativepg-valkey.md`](./paac-cloudnativepg-valkey.md) |
| CloudNativePG / Valkey operator | 已完成 | [`docs/paac-cloudnativepg-valkey-operator.md`](./paac-cloudnativepg-valkey-operator.md) |
| CloudNativePG / Valkey summary | 已完成 | [`/api/paac/cloudnativepg-valkey-summary`](/api/paac/cloudnativepg-valkey-summary) |
| CloudNativePG / Valkey gate | 已完成 | [`docs/paac-cloudnativepg-valkey-gate.md`](./paac-cloudnativepg-valkey-gate.md) |
| CloudNativePG / Valkey evidence | 已完成 | [`docs/paac-cloudnativepg-valkey-evidence.md`](./paac-cloudnativepg-valkey-evidence.md) |
| Keycloak / Ory Polis boundary | 已完成 | [`docs/paac-keycloak-ory-polis.md`](./paac-keycloak-ory-polis.md) |
| Keycloak / Ory Polis operator | 已完成 | [`docs/paac-keycloak-ory-polis-operator.md`](./paac-keycloak-ory-polis-operator.md) |
| Keycloak / Ory Polis summary | 已完成 | [`/api/paac/keycloak-ory-polis-summary`](/api/paac/keycloak-ory-polis-summary) |
| Keycloak / Ory Polis gate | 已完成 | [`docs/paac-keycloak-ory-polis-gate.md`](./paac-keycloak-ory-polis-gate.md) |
| Keycloak / Ory Polis evidence | 已完成 | [`docs/paac-keycloak-ory-polis-evidence.md`](./paac-keycloak-ory-polis-evidence.md) |
| OpenBao / ESO boundary | 已完成 | [`docs/paac-openbao-eso.md`](./paac-openbao-eso.md) |
| OpenBao / ESO operator | 已完成 | [`docs/paac-openbao-eso-operator.md`](./paac-openbao-eso-operator.md) |
| OpenBao / ESO summary | 已完成 | [`/api/paac/openbao-eso-summary`](/api/paac/openbao-eso-summary) |
| OpenBao / ESO gate | 已完成 | [`docs/paac-openbao-eso-gate.md`](./paac-openbao-eso-gate.md) |
| OpenBao / ESO evidence | 已完成 | [`docs/paac-openbao-eso-evidence.md`](./paac-openbao-eso-evidence.md) |
| SPIRE boundary | 已完成 | [`docs/paac-spire.md`](./paac-spire.md) |
| SPIRE operator | 已完成 | [`docs/paac-spire-operator.md`](./paac-spire-operator.md) |
| SPIRE summary | 已完成 | [`/api/paac/spire-summary`](/api/paac/spire-summary) |
| SPIRE gate | 已完成 | [`docs/paac-spire-gate.md`](./paac-spire-gate.md) |
| SPIRE evidence | 已完成 | [`docs/paac-spire-evidence.md`](./paac-spire-evidence.md) |
| 边界锁定 | 已完成 | [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md) |
| 执行登记册 | 已完成 | [`docs/paac-gap-registry.md`](./paac-gap-registry.md) |
| 责任域 | 已完成 | [`docs/paac-raci.md`](./paac-raci.md) |
| 企业验收 | 已完成 | [`src/server/paac-enterprise-acceptance.ts`](../src/server/paac-enterprise-acceptance.ts) |
| Vertical Slice 01 | 已完成 | [`docs/paac-vertical-slice-01.md`](./paac-vertical-slice-01.md) |
| Support Pack | 已完成 | [`docs/paac-support-pack.md`](./paac-support-pack.md) |
| 安全测试套件 | 已完成 | [`docs/paac-security-test-suite.md`](./paac-security-test-suite.md) |
| Tenant context | 已完成 | [`docs/paac-tenant-context.md`](./paac-tenant-context.md) |
| 租户隔离套件 | 已完成 | [`docs/paac-tenant-isolation-suite.md`](./paac-tenant-isolation-suite.md) |
| Agent release run | 已完成 | [`docs/paac-agent-release-run.md`](./paac-agent-release-run.md) |
| Agent eval gate | 已完成 | [`docs/paac-agent-eval-gate.md`](./paac-agent-eval-gate.md) |
| Capacity harness | 已完成 | [`docs/paac-capacity-harness.md`](./paac-capacity-harness.md) |
| Chaos suite | 已完成 | [`docs/paac-chaos-suite.md`](./paac-chaos-suite.md) |
| 合规基线 | 已完成 | [`docs/paac-compliance-baseline.md`](./paac-compliance-baseline.md) |
| 供应链基线 | 已完成 | [`docs/paac-supply-chain.md`](./paac-supply-chain.md) |
| SBOM fragment | 已完成 | [`src/app/api/supply-chain/sbom/route.ts`](../src/app/api/supply-chain/sbom/route.ts) |
| Audit / trace / cost | 已完成 | [`docs/paac-audit-trace-cost.md`](./paac-audit-trace-cost.md) |
| Audit / trace / cost operator | 已完成 | [`docs/paac-audit-trace-cost-operator.md`](./paac-audit-trace-cost-operator.md) |
| Local compose | 已完成 | [`docs/paac-compose-gate.md`](./paac-compose-gate.md) |
| Low-risk tool gate | 已完成 | [`src/app/api/paac/tool-slice-gate/route.ts`](../src/app/api/paac/tool-slice-gate/route.ts) |
| Observability gate | 已完成 | [`src/app/api/observability/gate/route.ts`](../src/app/api/observability/gate/route.ts) |
| Observability summary | 已完成 | [`src/app/api/observability/summary/route.ts`](../src/app/api/observability/summary/route.ts) |
| Supply chain gate | 已完成 | [`src/app/api/supply-chain/gate/route.ts`](../src/app/api/supply-chain/gate/route.ts) |
| Supply chain summary | 已完成 | [`src/app/api/supply-chain/summary/route.ts`](../src/app/api/supply-chain/summary/route.ts) |
| runtime 扩展目录 | 已完成 | [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) |
| 冻结基线 | 已完成 | [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md) |
| OpenAI Agents SDK summary | 已完成 | [`/api/paac/openai-agents-sdk-adapter`](/api/paac/openai-agents-sdk-adapter) |
| A2A runtime gateway summary | 已完成 | [`/api/paac/a2a-runtime-gateway`](/api/paac/a2a-runtime-gateway) |
| CrewAI contract spike summary | 已完成 | [`/api/paac/crewai-contract-spike`](/api/paac/crewai-contract-spike) |
| AgentScope contract spike summary | 已完成 | [`/api/paac/agentscope-contract-spike`](/api/paac/agentscope-contract-spike) |
| MetaGPT team template summary | 已完成 | [`/api/paac/metagpt-team-template`](/api/paac/metagpt-team-template) |
| Dify/Flowise provider adapter summary | 已完成 | [`/api/paac/dify-flowise-provider-adapter`](/api/paac/dify-flowise-provider-adapter) |
| LlamaIndex retrieval adapter summary | 已完成 | [`/api/paac/llamaindex-retrieval-adapter`](/api/paac/llamaindex-retrieval-adapter) |
| Runtime benchmark / final BOM summary | 已完成 | [`/api/paac/runtime-benchmark-final-bom`](/api/paac/runtime-benchmark-final-bom) |

## 推荐推进顺序

1. `PAAC-GAP-001` 差异总账
2. `PAAC-GAP-002` 完成定义与边界锁定
3. `PAAC-GAP-003` 责任域与 CODEOWNERS
4. `PAAC-GAP-004` 企业验收自动化
5. `PAAC-GAP-005` 第一条 Vertical Slice
6. `PAAC-GAP-006` 迁移 / 备份 / 恢复 / 升级验收
7. `PAAC-GAP-007` Customer Handover / Support Pack
8. `PAAC-GAP-008` runtime/provider catalog
9. `PAAC-GAP-009` 安全 / 隔离 / 可观测性 / 供应链
10. `PAAC-GAP-010` runtime 扩展 PR
11. `PAAC-GAP-011` V6.1 冻结与收口

## 仍需单独保留的专题

这些文档保留专题细节，不再作为主入口重复展开：

- [`docs/paac-001-project-domain.md`](./paac-001-project-domain.md)
- [`docs/paac-002-004-task-event-approval.md`](./paac-002-004-task-event-approval.md)
- [`docs/AgentHub-v2.1-roadmap.md`](./AgentHub-v2.1-roadmap.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md) 中的 `PAAC-115..166` 开放项
- [`docs/paac-runtime-extension-prs.md`](./paac-runtime-extension-prs.md) 中的 `PAAC-157..166`
- [`docs/paac-agent-runtime-port.md`](./paac-agent-runtime-port.md) 中的 `PAAC-157`
- [`docs/paac-agent-runtime-port-operator.md`](./paac-agent-runtime-port-operator.md) 中的 `PAAC-157`
- [`docs/paac-langgraph-adapter.md`](./paac-langgraph-adapter.md) 中的 `PAAC-158`
- [`docs/paac-langgraph-adapter-operator.md`](./paac-langgraph-adapter-operator.md) 中的 `PAAC-158`
- [`docs/paac-openai-agents-sdk-adapter.md`](./paac-openai-agents-sdk-adapter.md) 中的 `PAAC-159`
- [`docs/paac-openai-agents-sdk-adapter-operator.md`](./paac-openai-agents-sdk-adapter-operator.md) 中的 `PAAC-159`
- [`docs/paac-a2a-runtime-gateway.md`](./paac-a2a-runtime-gateway.md) 中的 `PAAC-160`
- [`docs/paac-a2a-runtime-gateway-operator.md`](./paac-a2a-runtime-gateway-operator.md) 中的 `PAAC-160`
- [`docs/paac-crewai-contract-spike.md`](./paac-crewai-contract-spike.md) 中的 `PAAC-161`
- [`docs/paac-crewai-contract-spike-operator.md`](./paac-crewai-contract-spike-operator.md) 中的 `PAAC-161`
- [`docs/paac-agentscope-contract-spike.md`](./paac-agentscope-contract-spike.md) 中的 `PAAC-162`
- [`docs/paac-agentscope-contract-spike-operator.md`](./paac-agentscope-contract-spike-operator.md) 中的 `PAAC-162`
- [`docs/paac-metagpt-team-template.md`](./paac-metagpt-team-template.md) 中的 `PAAC-163`
- [`docs/paac-metagpt-team-template-operator.md`](./paac-metagpt-team-template-operator.md) 中的 `PAAC-163`
- [`docs/paac-dify-flowise-provider-adapter.md`](./paac-dify-flowise-provider-adapter.md) 中的 `PAAC-164`
- [`docs/paac-dify-flowise-provider-adapter-operator.md`](./paac-dify-flowise-provider-adapter-operator.md) 中的 `PAAC-164`
- [`docs/paac-llamaindex-retrieval-adapter.md`](./paac-llamaindex-retrieval-adapter.md) 中的 `PAAC-165`
- [`docs/paac-llamaindex-retrieval-adapter-operator.md`](./paac-llamaindex-retrieval-adapter-operator.md) 中的 `PAAC-165`
- [`docs/paac-runtime-benchmark-final-bom.md`](./paac-runtime-benchmark-final-bom.md) 中的 `PAAC-166`
- [`docs/paac-runtime-benchmark-final-bom-operator.md`](./paac-runtime-benchmark-final-bom-operator.md) 中的 `PAAC-166`

## 冻结规则

- 后续新增必须能落到 gap registry 或 runtime PR 目录。
- 后续新增必须能生成验证记录。
- 冻结后不再用文档扩写替代真实实现。

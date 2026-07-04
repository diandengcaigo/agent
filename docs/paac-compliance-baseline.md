# PAAC Compliance Baseline

更新时间：2026-06-28

## 目标

把安全、隔离、可观测性和供应链的企业基线收束为可检查的文档和代码入口。

## 当前基线

- 安全隔离与命令边界：`docs/security/agent-permission-isolation.md`
- 安全实现入口：`src/server/security.ts`
- 安全测试套件：`docs/paac-security-test-suite.md`
- Tenant context：`docs/paac-tenant-context.md`
- 租户隔离套件：`docs/paac-tenant-isolation-suite.md`
- Agent release run：`docs/paac-agent-release-run.md`
- provider smoke readiness gate：`src/server/provider-smoke-readiness.ts`
- provider smoke / security 套件摘要：`src/server/security-suite.ts`
- agent 评估门禁：`docs/paac-agent-eval-gate.md`
- agent 评估摘要：`src/server/agent-eval-gate.ts`
- capacity harness：`docs/paac-capacity-harness.md`
- capacity 摘要：`src/server/capacity-harness.ts`
- chaos suite：`docs/paac-chaos-suite.md`
- chaos 摘要：`src/server/chaos-suite.ts`
- 可观测性与 SLO 基线：`docs/paac-otel-slo.md`
- 供应链基线：`docs/paac-supply-chain.md`
- 企业验收和恢复证据：`docs/validation/native-multi-agent-v1-acceptance.md`
- 支持和恢复 runbook：`docs/runbooks/real-agent-smoke.md`

## 说明

本仓库当前采用“可执行基线 + 可复核证据”的方式补齐企业合规要求；未引入外部平台之前，先把验证路径、文档路径和责任边界固定下来。

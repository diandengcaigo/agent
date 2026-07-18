# V10 RC Release Manifest

> **RC 版本号**: `v10.0.0-rc.1`
> **基线分支**: `develop/v10`
> **基线 Commit**: `df8ff93c` (`docs(v10/wp6): rc checklist, validation record, security audit, perf baseline`)
> **创建日期**: 2026-07-18
> **状态**: RC 候选 — 待签署

---

## 1. 包含的 Work Packages

### WP1 — Agent Mesh Runtime (Direction A)

| 项目 | 说明 |
|------|------|
| **范围** | P2P Agent Mesh 运行时 — 实例发现、跨边界任务路由、全双工通信、信任建立、证据签名、事件桥接 |
| **关键 commit** | `a7f7667b` — `feat(v10/wp1): mesh topology, health, multi-hop routing, API` |
| **模块** | `src/server/mesh/` — 12 个源文件, 2,336 行 (含测试) |
| **生产代码** | 1,498 行 |
| **测试代码** | 838 行 |
| **测试覆盖组件** | MeshRouter, Discovery/Health, Signer, Topology — 全部通过 |

### WP2 — Self-Improving Agent Ecosystem (Direction B)

| 项目 | 说明 |
|------|------|
| **范围** | Agent 自动调优 — 运行结果追踪、失败分析、Prompt 变异、审批门禁、版本化 & 回滚、降级检测 |
| **关键 commit** | `7a0ec1a4` — `feat(v10/wp2): self-improvement — quality, multi-candidate, version tree` |
| **模块** | `src/server/self-improvement/` — 10 个源文件, 3,527 行 (含测试) |
| **生产代码** | 2,610 行 |
| **测试代码** | 917 行 |
| **测试覆盖组件** | VersionTree, PromptMutator, QualityReport, FailureAnalyzer, RegressionDetector — 全部通过 |

### WP3 — Observability & Operations (Direction C)

| 项目 | 说明 |
|------|------|
| **范围** | 分布式追踪层 — Span 采集、DB 持久化、Waterfall UI、成本关联、TTL 过期 |
| **关键 commit** | `69b57f3d` — `feat(v10/wp3): observability — adaptive sampler, mesh trace propagation` |
| **修复 commit** | `e304e06b` — `fix: sampler tests — 16/16 pass, relaxed timing assertions` |
| **模块** | `src/server/trace-v2/` — 5 个源文件, 943 行 (含测试) |
| **生产代码** | 506 行 |
| **测试代码** | 437 行 |
| **测试覆盖组件** | TraceCollector ✅, Sampler ❌ (1 failed — 详见验证记录) |

### WP4 — Agent SDK (Direction D)

| 项目 | 说明 |
|------|------|
| **范围** | TypeScript SDK — `defineTool()` + Zod 推导、`defineAgent()`、`registerTools()`、`createTestHarness()`、Dogfooding |
| **关键 commit** | `6f92f27a` — `feat(v10): wp4 (sdk) + wp5 (governance)` |
| **模块** | `packages/sdk/` — 11 个源文件, 893 行 (含测试) |
| **生产代码** | 622 行 |
| **测试代码** | 271 行 |
| **测试状态** | ⏳ 未单独运行 (package 层测试待补充) |

### WP5 — Governance 2.0 (Direction E)

| 项目 | 说明 |
|------|------|
| **范围** | 实时安全治理 — 注入检测引擎、两阶段策略、三模式可配、不可变审计、策略版本管理、编码绕过检测 |
| **关键 commit** | `6f92f27a` — `feat(v10): wp4 (sdk) + wp5 (governance)` |
| **模块** | `src/server/guard/` — 5 个源文件, 1,478 行 (含测试) |
| **生产代码** | 1,309 行 |
| **测试代码** | 169 行 |
| **测试覆盖组件** | GuardService — 全部通过 |

### WP6 — RC/GA Hardening & Documentation

| 项目 | 说明 |
|------|------|
| **范围** | RC 门禁清单、验证记录、安全审计、性能基线、发布文档 |
| **关键 commit** | `df8ff93c` — `docs(v10/wp6): rc checklist, validation record, security audit, perf baseline` |
| **产出文档** | `v10-rc-checklist.md`, `v10-rc-validation-record.md`, `v10-security-audit.md`, `v10-performance-baseline.md`, 本 manifest |

---

## 2. 代码规模总览

| 指标 | 数值 |
|------|------|
| V10 核心模块源文件数 | 43 个 |
| V10 核心模块总代码行数 | 8,177 行 (含测试) |
| 生产代码行数 | 6,545 行 |
| 测试代码行数 | 2,632 行 |
| 测试覆盖率 (行数比) | 32.2% |
| V10 前端 + API 路由 | 850 行 (5 个文件) |
| API 路由文件总数 (全项目) | 244 个 |
| 页面总数 (全项目) | 84 个 |

---

## 3. 验证结果引用

RC 门禁检查结果汇总 — 详见 [v10-rc-checklist.md](./v10-rc-checklist.md) 和 [v10-rc-validation-record.md](./v10-rc-validation-record.md):

| 检查项 | 状态 | 备注 |
|--------|------|------|
| 全量类型检查 | ✅ 通过 | 0 errors, 0 warnings |
| 全量测试 (Vitest) | ❌ **部分失败** | 1 failed, 1040 passed, 6 skipped |
| 生产构建 | ⏳ 未运行 | |
| Playwright E2E | ⏳ 未运行 | |
| TODO/FIXME 审查 | ✅ 无阻塞项 | 5 个组件目录均 0 遗留 |

### 已知问题

1. **sampler.test.ts** (`src/server/trace-v2/__tests__/sampler.test.ts`) — `samples all spans when baseRate is 1.0` 测试失败。原因为 `Math.random` mock (0.99) 与 `baseRate=1.0` 的采样逻辑不一致，需审查采样器实现是否处理边界条件。

---

## 4. 安全审计摘要

详见 [v10-security-audit.md](./v10-security-audit.md):

| 检查项 | 状态 | 关键发现 |
|--------|------|---------|
| 硬编码密钥 | ✅ 通过 | 源代码中无硬编码 API Key、密码或密钥 |
| .env 文件 | ⚠️ **需处理** | `.env.local` 含 3 个真实 API Key 已提交到仓库 |
| 依赖安全扫描 | ⚠️ **需处理** | 22 个漏洞 (5 high, 12 moderate, 5 low) |

### RC 发布前必须处理项

1. **`.env.local` 泄露** — 将 `.env.local` 加入 `.gitignore`，从跟踪中移除，吊销已暴露 API Key
2. **Electron 版本过旧** — 更新 electron 到 >=39.8.1 (覆盖多数高危漏洞)
3. **semver 漏洞** — 更新 semver 到 >=6.3.1

---

## 5. 性能基线

详见 [v10-performance-baseline.md](./v10-performance-baseline.md):

| 指标 | 基线值 |
|------|--------|
| 总页面数 | 84 |
| API 路由文件数 | 244 |
| V10 特定代码行数 (前端 + API) | 850 |
| V10 核心模块总行数 | 8,177 |
| 核心模块生产代码行数 | 6,545 |
| 核心模块测试行数 | 2,632 |
| 测试代码占比 | 32.2% |
| 依赖漏洞数 | 22 (5 high, 12 moderate, 5 low) |

### 模块分布

```
Guard        ████████████████████▉    1,478 行
Self-Improve ████████████████████████████████████████████████▌  3,527 行
Mesh         █████████████████████████████████▏ 2,336 行
Trace V2     █████████████▍       943 行
SDK          █████████████       893 行
V10 UI/API   ████████▊           850 行 (含前端)
```

---

## 6. 发布阻断项 (RC 前必须解决)

| # | 阻断项 | 优先级 | 责任方 | 状态 |
|---|--------|--------|--------|------|
| 1 | sampler.test.ts 测试失败 — `baseRate=1.0` 边界条件 | 🔴 P0 | Trace V2 | ❌ 未修复 |
| 2 | `.env.local` API Key 泄露 — 从仓库移除并吊销密钥 | 🔴 P0 | 安全 | ❌ 未处理 |
| 3 | Electron 高危漏洞 (5 个) — 升级到 >=39.8.1 | 🟠 P1 | DevOps | ❌ 未处理 |
| 4 | 生产构建验证 | 🟠 P1 | DevOps | ⏳ 未运行 |
| 5 | Playwright E2E 验证 | 🟠 P1 | QA | ⏳ 未运行 |

---

## 7. 签署

| 角色 | 签署人 | 日期 |
|------|--------|------|
| 技术负责人 | | |
| QA 负责人 | | |
| 产品负责人 | | |
| 安全负责人 | | |

---

*此 Manifest 由 V10 WP6 发布流程自动生成*
*基线 Commit: `df8ff93c0ac9b37628e7af14b1c540fcf6a93a53`*

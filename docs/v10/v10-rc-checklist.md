# V10 RC/GA 门禁清单

> **版本**: V10
> **分支**: `develop/v10`
> **创建日期**: 2026-07-18
> **状态**: In Progress — 见 [验证记录](./v10-rc-validation-record.md)

---

## RC 门禁清单

### 代码质量

- [x] **全量类型检查通过**
  - 命令: `node node_modules/typescript/bin/tsc --noEmit`
  - 结果: ✅ 通过 — 0 errors, 0 warnings
- [ ] **全量测试通过 (Vitest)**
  - 命令: `node node_modules/vitest/vitest.mjs run`
  - 结果: ❌ 部分失败 — 1 failed (sampler.test.ts), 1040 passed, 6 skipped
- [ ] **生产构建通过**
  - 命令: `pnpm build`
  - 预期: 构建成功, 无错误
- [ ] **Playwright E2E 通过**
  - 命令: `pnpm e2e`
  - 预期: 全部 passed

### 组件测试覆盖

- [ ] **Mesh 组件** (`src/server/mesh/`)
- [ ] **Self-Improvement 组件** (`src/server/self-improvement/`)
- [ ] **Trace V2 组件** (`src/server/trace-v2/`)
- [ ] **Guard 组件** (`src/server/guard/`)
- [ ] **SDK 包** (`packages/sdk/`)

### 安全审计

- [ ] **依赖扫描**: `pnpm audit` 或 `pnpm audit --prod`
- [ ] **密钥检查**: 确认无硬编码密钥/token/密码在代码中
- [x] **TODO/FIXME 审查**: 代码中无遗留的 TODO/FIXME 阻塞项 (5个组件目录均已检查, 0个找到)

### 性能基线

- [ ] **V10 页面加载时间**: 首次内容渲染 (FCP) / 交互时间 (TTI) 在基准范围内
- [ ] **API 响应时间**: 关键 API 端点 P99 延迟在 SLA 内

### 文档

- [ ] **README**: 项目说明完整、版本号已更新
- [ ] **API 文档**: 新增/变更 API 已记录
- [ ] **Migration Guide**: 从 V9 到 V10 的迁移指南已准备

---

## 签署

| 角色 | 签署人 | 日期 |
|------|--------|------|
| 技术负责人 | | |
| QA 负责人 | | |
| 产品负责人 | | |

---

*此清单由 RC/GA 硬化流程自动生成*

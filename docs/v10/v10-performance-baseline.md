# V10 性能基线报告

> **版本**: V10
> **分支**: `develop/v10`
> **创建日期**: 2026-07-18
> **状态**: 完成

---

## 1. 页面数量统计

### 总页面数: **84**

| 区域 | 页面路径 | 数量 |
|------|---------|------|
| **通用** | `src/app/page.tsx` | 1 |
| **Console** | `src/app/console/page.tsx` | 1 |
| **Audit** | `src/app/audit/page.tsx` | 1 |
| **Management** | `src/app/management/`, `src/app/management/paac/` | 2 |
| **Mobile** | `src/app/mobile/`, `src/app/mobile/approvals/`, `src/app/mobile/runs/[runId]/` | 3 |
| **Org** | `src/app/org/[orgId]/projects/` | 1 |
| **Projects** | `src/app/projects/`, `src/app/projects/new/`, `src/app/projects/[projectId]/` + 子页面 | 12 |
| **V10** | `src/app/v10/observability/` | 1 |
| **V2** | `src/app/v2/` | 1 |
| **V6** | `src/app/v6/` + 子页面 (agents, context, cost, docs, governance, guard, marketplace, replay, workflows) | 10 |
| **V7** | `src/app/v7/` + capabilities (13个子页面) + docs | 16 |
| **其他** | remaining page files | 35 |

### V10 特定页面

| 页面文件 | 行数 |
|---------|------|
| `src/app/v10/observability/page.tsx` | 586 |

---

## 2. API 路由数量统计

### 总 API 路由文件: **244**

| 前缀 | 路由文件 |
|------|---------|
| `src/app/api/` | 244 个 `route.ts` / `route.tsx` 文件 |

### V10 特定 API 路由

| 路由文件 | 行数 |
|---------|------|
| `src/app/api/v10/guard/stats/route.ts` | 26 |
| `src/app/api/v10/observability/summary/route.ts` | 81 |
| `src/app/api/v10/observability/traces/route.ts` | 77 |
| `src/app/api/v10/observability/traces/[id]/route.ts` | 80 |

**V10 API 路由总计**: 4 个文件，264 行

---

## 3. V10 核心模块代码统计

### V10 前端代码

| 区域 | 文件 | 行数 |
|------|------|------|
| V10 页面 | `src/app/v10/observability/page.tsx` | 586 |
| V10 API 路由 | 4 个文件 | 264 |
| **V10 总计** | **5 个文件** | **850 行** |

### V10 后端核心模块

| 模块 | 文件数 | 总行数 | 测试行数 | 生产代码行数 |
|------|--------|--------|---------|------------|
| **Guard** (`src/server/guard/`) | 5 | 1,478 | 169 | 1,309 |
| **Self-Improvement** (`src/server/self-improvement/`) | 10 | 3,527 | 917 | 2,610 |
| **Mesh** (`src/server/mesh/`) | 12 | 2,336 | 838 | 1,498 |
| **Trace V2** (`src/server/trace-v2/`) | 5 | 943 | 437 | 506 |
| **SDK** (`packages/sdk/`) | 11 | 893 | 271 | 622 |

### 模块合计

| 指标 | 数值 |
|------|------|
| 总文件数 | 43 个源文件 |
| 总代码行数 | **8,177 行**（含测试） |
| 生产代码行数 | **6,545 行** |
| 测试代码行数 | **2,632 行** |
| 测试覆盖率（行数比） | **32.2%** |

---

## 4. V10 特性代码分布图

```
Guard        ████████████████████▉    1,478 行
Self-Improve ████████████████████████████████████████████████▌  3,527 行
Mesh         █████████████████████████████████▏ 2,336 行
Trace V2     █████████████▍       943 行
SDK          █████████████       893 行
V10 UI/API   ████████▊           850 行（含前端）
```

---

## 5. 基线摘要

| 指标 | 基线值 |
|------|--------|
| 总页面数 | 84 |
| API 路由文件数 | 244 |
| V10 特定代码行数 | 850 (前端 + API 路由) |
| V10 核心模块总行数 | 8,177 |
| 核心模块生产代码行数 | 6,545 |
| 核心模块测试行数 | 2,632 |
| 测试代码占比 | 32.2% |
| 依赖漏洞数 | 22 (5 high, 12 moderate, 5 low) |

---

*由 V10 WP6 性能基线任务自动生成*

# DESIGN.md + taste-skill 深度技术分析 & AgentHub 前端集成可行性报告

> 分析日期：2026-07-18
> 作者：Hermes Agent (deepseek-v4-flash)
> 数据来源：GitHub README / API 目录结构、本地 AgentHub 源码

---

## 总览速览

| 项目 | Stars | 语言 | 许可证 | 定位 |
|------|-------|------|--------|------|
| **DESIGN.md** | 26K | TypeScript | Apache-2.0 | 设计系统 token 格式规范 + CLI |
| **taste-skill** | 64.7K | Markdown/JS | MIT | 面向 AI Agent 的「反俗套」前端品味规则集合 |
| **AgentHub 当前状态** | — | TypeScript | AGPL-3.0 | 已集成 DESIGN.md v0.3.0，有 `design:lint` 脚本，有完整 DESIGN.md |

**核心结论：AgentHub 已初步集成 DESIGN.md，与 taste-skill 的集成潜力极高但尚未实施。**

---

# 第一部分：DESIGN.md 深度分析

## 1.1 项目架构

**仓库结构（`@google/design.md`）**：
```
├── src/              # TypeScript 源码
│   ├── cli/          # CLI 入口（lint/diff/export/spec）
│   ├── linter/       # 九条 lint 规则引擎
│   ├── parser/       # YAML front matter + Markdown 解析
│   ├── exporter/     # 导出引擎（Tailwind v3/v4, DTCG）
│   └── types/        # 类型定义
├── docs/spec.md      # 完整格式规范
├── examples/         # 示例 DESIGN.md 文件
├── package.json      # @google/design.md CLI + library
└── PHILOSOPHY.md     # 设计哲学
```

## 1.2 Token Schema 分析

```
DESIGN.md = YAML Front Matter (machine-readable tokens) + Markdown Body (human-readable rationale)
```

### 支持的 Token 类型

| 类型 | 格式 | 示例 | 解析复杂度 |
|------|------|------|-----------|
| **Color** | 任意 CSS 颜色值 | `#1A1C1E`, `oklch(62% 0.18 250)` | 中 — 需支持 CSS Color Level 4 |
| **Dimension** | number + unit | `48px`, `-0.02em` | 低 |
| **Token Reference** | `{path.to.token}` | `{colors.primary}` | 低 — 但 resolve 链可嵌套 |
| **Typography** | 对象 `{fontFamily, fontSize, ...}` | `{fontFamily: "Public Sans", fontSize: "3rem"}` | 中 — 含 8 个子字段 |
| **Component** | 名称 + 子令牌对象 | `button-primary: {backgroundColor, textColor, ...}` | 中 — 支持 varient（hover/active） |

### 预定义 Section 规范（8 个强制顺序）

1. Overview → 2. Colors → 3. Typography → 4. Layout → 5. Elevation & Depth → 6. Shapes → 7. Components → 8. Do's and Don'ts

**关键设计理念**：未知 section 保留不报错，未知 token name 接受，未知 component property 接受（warn only）。

## 1.3 CLI 功能矩阵

| CLI 命令 | 功能 | 输出格式 | 核心价值 |
|----------|------|----------|----------|
| `lint` | 9 条规则验证 + WCAG AA 对比度检查 | JSON | **AgentHub 已集成** |
| `diff` | 两个 DESIGN.md 间 token 级差异分析 | JSON | 版本回退检测 |
| `export --format json-tailwind` | Tailwind v3 `theme.extend` | JSON | 前端直接消费 |
| `export --format css-tailwind` | Tailwind v4 `@theme {}` CSS | CSS | **Tailwind v4 兼容（AgentHub 用 Tailwind v4）** |
| `export --format dtcg` | W3C Design Tokens Format | JSON | 行业标准互操作 |
| `spec` | 输出格式规范 | Markdown/JSON | **可注入 Agent 提示词** |

## 1.4 九条 Lint 规则

| Rule | Severity | 检查内容 | AgentHub 价值 |
|------|----------|----------|---------------|
| `broken-ref` | error | Token reference 无法解析 | 防止设计 token 断裂 |
| `missing-primary` | warning | 无 primary color | 确保设计完整性 |
| `contrast-ratio` | warning | WCAG AA (4.5:1) 对比度检查 | **可直接复用** |
| `orphaned-tokens` | warning | 定义了但不被组件引用的 token | 保持设计系统整洁 |
| `token-summary` | info | 各 section token 计数 | 调试辅助 |
| `missing-sections` | info | 可选 section 缺失提示 | 设计完整性 |
| `missing-typography` | warning | 有颜色但无字体 token | 设计完整性 |
| `section-order` | warning | section 顺序合规 | 规范一致性 |
| `unknown-key` | warning | YAML key 疑似拼写错误 | 防错 |

## 1.5 程序化 API

```typescript
import { lint } from '@google/design.md/linter';
const report = lint(markdownString);
// report.findings       → Finding[]
// report.summary        → { errors, warnings, info }
// report.designSystem   → Parsed DesignSystemState
```

**可以直接被 AgentHub 的工具系统消费**，无需通过 CLI 子进程。

---

# 第二部分：taste-skill 深度分析

## 2.1 项目架构

```
taste-skill/
├── skills/                          # 14 个 SKILL.md 文件
│   ├── taste-skill/                 # 主 skill（v2 experimental）
│   ├── taste-skill-v1/              # v1 旧版本保留
│   ├── gpt-tasteskill/              # GPT/Codex 强化版
│   ├── image-to-code-skill/         # 图片→分析→代码 工作流
│   ├── redesign-skill/              # 改造现有项目
│   ├── soft-skill/                  # 高端宁静风格
│   ├── output-skill/                # 输出完整性强制
│   ├── minimalist-skill/            # 极简主义
│   ├── brutalist-skill/             # 粗野主义
│   ├── stitch-skill/                # Google Stitch 兼容（含 DESIGN.md 导出）
│   ├── imagegen-frontend-web/       # 图片生成：Web 设计
│   ├── imagegen-frontend-mobile/    # 图片生成：移动端
│   └── brandkit/                    # 品牌套件
├── research/                        # 设计研究文档
├── .claude-plugin/                  # Claude Code 插件配置
└── assets/                          # README 资源
```

## 2.2 SKILL.md 格式分析

SKILL.md 是 **Vercel Agent Skills 生态**的标准化格式：

```yaml
---
name: design-taste-frontend
description: 让 AI Agent 生成具有设计品味的 UI
author: leonxlnx
version: "2.0.0-experimental"
consumes: ["design_brief", "user_requirements"]
produces: ["code_output", "design_system"]
---
```

每个 SKILL.md 是一个**自包含的 Agent prompt 模板**，安装了 `npx skills add` 后，Agent 在代码生成时会自动加载并遵守其中的规则。

## 2.3 品味规则体系（核心价值）

taste-skill 的核心不是代码库，而是一套**可注入的品味规则集合**。以下是主要规则维度：

### 2.3.1 颜色规则
- **禁止默认 Bootstrap 色板**（#007bff, #6c757d 等）
- 要求自定义主色 + 辅色 + 强调色搭配
- 禁止纯黑白灰，要求有「色温」
- 要求考虑明暗主题

### 2.3.2 排版规则
- 强制的字体层级（headline/body/caption）
- 禁用 `font-weight: 700` 作为唯一强调手段
- 要求 `letter-spacing` 配合
- 行距规则（body: 1.6, headline: 1.15）
- **反默认系统字体**，要求引入特色字体（Google Fonts 等）

### 2.3.3 布局规则
- 要求有系统化间距（4px/8px 网格）
- 禁止「居中万能」
- 要求 whitespace 留白
- 信息密度控制（VARIANCE / DENSITY 两个调节旋钮）

### 2.3.4 交互动效规则
- 要求 GSAP 或 CSS 过渡
- 滚动触发的入场动画
- hover 磁吸效果
- **禁止默认的 `transition: all 0.3s ease`**
- MOTION_INTENSITY 调节旋钮（1-10）

### 2.3.5 内容规则
- 硬禁止 em-dash（—）用作占位符
- 要求真实的示例内容
- `Lorem ipsum` → 替换为上下文相关占位文本

### 2.3.6 Stitch-skill（与 DESIGN.md 交叉点）

`stitch-skill` 是 taste-skill 的一个子 skill，它**包含可选的 DESIGN.md 导出格式**，说明两个项目之间已经有互操作的先例。

## 2.4 三个调节旋钮（核心创新）

```
DESIGN_VARIANCE: 1-10   → 布局实验性（低=居中整洁，高=非对称/现代）
MOTION_INTENSITY: 1-10  → 动效深度（低=hover，高=滚动/磁吸）
VISUAL_DENSITY: 1-10    → 信息密度（低=宽松，高=仪表盘密集）
```

这三个旋钮使 taste-skill 不只是固定规则，而是**可调的品味参数**——这是与 DESIGN.md 集成的关键接口点。

---

# 第三部分：AgentHub 前端集成可行性分析

## 3.1 AgentHub 当前状态

### 已确认的集成点

| 维度 | 当前状态 | 证据 |
|------|----------|------|
| **DESIGN.md CLI** | ✅ 已集成 v0.3.0 | `package.json` 中 `@google/design.md: 0.3.0` 作为 devDependency |
| **`design:lint` 脚本** | ✅ 可使用 | `"design:lint": "designmd lint DESIGN.md"` |
| **本地 DESIGN.md** | ✅ 已完成 | `/e/bitdance-agenthub/DESIGN.md` 291 行完整设计系统 |
| **"UI 设计师" Agent** | ✅ 内置 | 专门 Agent 接收 PRD → 输出风格指南（document 类型 artifact） |
| **"前端工程师" Agent** | ✅ 内置 | 可读取风格指南 → 生成 web_app 产物 |
| **Orchestrator** | ✅ 内置 | 编排 PRD → 风格指南 → web_app → review 的产物链路 |
| **Tailwind v4** | ✅ 已使用 | `@tailwindcss/postcss: ^4.3.2` |
| **shadcn/ui** | ✅ 已使用 | `shadcn: ^4.13.0` |
| **GSAP 动画** | ✅ 已使用 | `gsap: ^3.15.0`, `@gsap/react: ^2.1.2` |
| **taste-skill 集成** | ❌ 未进行 | 无引用 |
| **MCP/Plugin 系统** | ✅ 已实现 | AgentHub 有 plugin 系统 + MCP 工具接入能力 |

### 3.1.1 AgentHub 的七 Agent 协作流

```
用户需求 → Orchestrator (ag_orchestrator)
           ├── PM 小灰 (ag_pm) → PRD (document artifact)
           ├── UI 设计师 (ag_designer) → 风格指南 (document artifact)
           ├── 前端工程师 (ag_frontend) → web_app artifact / 本地项目
           └── Reviewer (ag_reviewer) → 审查报告
```

当前 `UI 设计师` Agent 的 system prompt 要求输出纯文本的风格指南。如果集成 DESIGN.md，可以升级为**结构化 token 输出**。

## 3.2 DESIGN.md 集成方案

### 方案 A：Agent 生成 DESIGN.md 产物（高优先级）

**当前问题**：`UI 设计师` Agent 输出的是自由文本「风格指南」，前端工程师需要自己从中提取设计参数。

**改进方案**：

1. 修改 `ag_designer` 的 system prompt，要求在风格指南末尾包含 **YAML front matter 格式的 DESIGN.md token**。
2. 将风格指南 artifact 的 `type` 扩展为支持 `design-system`，或者允许 document artifact 内部包含 DESIGN.md 兼容的 front matter。
3. AgentHub 前端可以提供一个 **DESIGN.md 差异对比视图**：Agent 修改设计 token 后，UI 显示 token 变化前后的对比。

**具体改动点**：
- `builtin-agents.ts`：在 `ag_designer` 的 system prompt 追加 DESIGN.md 格式约束
- 新增 artifact subtype 或在现有 document 类型中约定 `frontMatter` 字段
- 在 `@google/design.md` 的 lint 结果之上包装 UI 组件

### 方案 B：DESIGN.md → Tailwind v4 Theme 实时转换（中优先级）

AgentHub 已有 DESIGN.md 和 Tailwind v4。可以：

1. 在 AgentHub 设置面板中，提供一个**DESIGN.md 编辑区域**（带有语法高亮 + 实时 lint）。
2. 修改后自动运行 `designmd export --format css-tailwind`，生成 `@theme {}` 块。
3. 将生成的 CSS 注入到 AgentHub 前端（例如通过 CSS custom properties 或动态 style 标签）。
4. 前端组件实时反映设计系统变更。

**架构位置**：
- L5 UI: 新增 `DesignSystemEditor.tsx` 组件
- L4 State: 在 Zustand store 中新增 `designSystem` 和 `designChanges` 字段
- L3 Service: 新增 `design-service.ts` 封装 lint/export/diff 调用

### 方案 C：DESIGN.md 的 Agent 工具化（低优先级）

将 DESIGN.md 的 CLI 命令包装为 Agent 工具：

```typescript
// src/server/tools/design-tools.ts
design_lint(filePath) → lint 结果 JSON
design_diff(before, after) → diff 结果 JSON
design_export(filePath, format) → 导出结果
```

这样任何 Agent（不仅仅是 `ag_designer`）都可以在对话中直接操作 DESIGN.md。

## 3.3 taste-skill 集成方案

### 方案 A：SKILL.md → Agent system prompt 注入（最高优先级、最小成本）

taste-skill 的核心价值在于其 SKILL.md 文件本身就是 **Agent prompt 模板**。AgentHub 的 `CustomAgentAdapter` 有灵活的 system prompt 机制。

**集成方式**：

1. 在 AgentHub 的「Agent 创建 / 编辑」页面中，新增**品味预设**下拉菜单。
2. 预设包括：默认、极简（minimalist-skill）、粗野（brutalist-skill）、高端宁静（soft-skill）。
3. 每个预设对应一个 taste-skill 的 SKILL.md 内容，作为 `ag_frontend` Agent 的 system prompt 的附加段。
4. 用户可以在对话前或对话中切换品味预设。

**具体改动点**：
- `src/components/create-agent-dialog.tsx`：在 Agent 创建表单中新增「品味预设」选择器
- `src/server/agent-runner.ts`：在 `buildAdapterInput` 中，当 agent 是 `ag_frontend` 或 `ag_designer` 时，注入选中的 taste-skill prompt
- `src/shared/types.ts`：新增 `TastePreset` 类型

### 方案 B：三个调节旋钮 → AgentHub UI 控件（高优先级）

taste-skill 的 **DESIGN_VARIANCE / MOTION_INTENSITY / VISUAL_DENSITY** 三个旋钮是绝佳的 UI 交互点。

**集成方式**：

1. 在 AgentHub 的聊天面板侧栏或设置面板中，新增三个滑块（1-10）。
2. 用户可以在对话前或对话中实时调整。
3. 调整结果 → 注入到 Agent 的 system prompt。

```typescript
// UI 组件
<DesignKnob label="布局方差" value={variance} onChange={setVariance} />
<DesignKnob label="动效强度" value={motion} onChange={setMotion} />
<DesignKnob label="信息密度" value={density} onChange={setDensity} />
```

**架构位置**：
- L5 UI: 新增 `TasteControls.tsx` 组件，放在聊天面板顶部或侧栏
- L4 State: 在 Zustand store 中新增 `tasteSettings` 字段
- L3 Service: 在 `agent-runner.ts` 的 system prompt 构建中加入品味参数

### 方案 C：taste-skill 作为 AgentHub 内置 Skill 插件（中优先级）

利用 AgentHub 已有的 `agent_skills` 和 `cron_jobs` 表：

1. 将 taste-skill 的 SKILL.md 文件注册为 AgentHub 的内置 Skills。
2. 用户在「管理 → Skill」页面可以启用/禁用。
3. 启用后，Agent 在生成 UI 时自动加载对应的品味规则。
4. 利用已有的 Skill 管理 API（参考 CLAUDE.md 中提到的 `agent_skills` 表）。

### 方案 D：stitch-skill 与 DESIGN.md 的交叉集成（已有先例）

taste-skill 的 `stitch-skill` 已经包含可选的 DESIGN.md 导出格式。这意味着：

1. `ag_designer` 可以同时输出 DESIGN.md 格式的设计 token + taste-skill 的品味规则。
2. `ag_frontend` 收到两者后，先 parse DESIGN.md 得到具体 token 值，再遵循 taste-skill 的品味规则做布局/动效决策。
3. 形成「DESIGN.md 提供精确参数 + taste-skill 提供品味约束」的双层设计系统。

**这是最理想的集成状态**，但实现复杂度最高。

## 3.4 集成优先级建议

| 优先级 | 方案 | 工作量 | 影响面 | 风险 |
|--------|------|--------|--------|------|
| **P0** | taste-skill 三旋钮 → AgentHub UI | 1-2 天 | 全局前端体验 | 低 — 纯 UI + prompt 注入 |
| **P0** | taste-skill SKILL.md → Agent prompt 注入 | 0.5-1 天 | Agent 输出质量 | 低 — 纯 prompt 修改 |
| **P1** | DESIGN.md Agent 工具化（lint/diff/export） | 2-3 天 | 所有 Agent | 低 — 包装现有 CLI |
| **P1** | DESIGN.md → Tailwind v4 实时转换 | 2-3 天 | 前端设计系统 DevOps | 中 — 需要动态 CSS 注入 |
| **P2** | DESIGN.md 差异对比 UI | 2-3 天 | UX | 中 — 需要新的 UI 空间 |
| **P2** | Stitch-skill + DESIGN.md 双输出 | 3-5 天 | Agent 设计工作流 | 中 — Agent prompt 复杂度提升 |
| **P3** | taste-skill 作为内置 Skill 插件 | 1-2 天 | 管理界面 | 低 — 复用现有 Skill 系统 |

## 3.5 技术约束与注意事项

### AgentHub 架构约束
- **五层分层铁律**：UI 不能直接调 LLM SDK，必须经过 L3 Service
- **`@google/design.md` 是 devDependency**：如果要在运行时使用（export 转 Tailwind），需要移到 dependencies
- **设计系统规范**：AgentHub 自身有完整的 DESIGN.md，任何前端 UI 组件扩展必须遵循已有的设计 token

### 技术兼容性
- AgentHub 使用 Tailwind v4（`@tailwindcss/postcss v4.3.2`）→ DESIGN.md 的 `export --format css-tailwind` 输出的是 v4 格式的 `@theme {}`，完全兼容
- AgentHub 使用 GSAP v3 和 `@gsap/react` → taste-skill 强依赖 GSAP 的动效规则可以无缝集成
- AgentHub 使用 lucide-react 图标 → 与 taste-skill 的反默认设计哲学一致
- AgentHub 的 shadcn/ui 组件库与 taste-skill 的「反默认 Bootstrap」理念一致

### 许可证兼容性
- DESIGN.md: Apache-2.0 ✅ 可自由集成
- taste-skill: MIT ✅ 可自由集成
- AgentHub: AGPL-3.0-only ⚠️ 注意 AGPL 的传播要求

---

# 第四部分：总结

## 发现摘要

### DESIGN.md
1. **AgentHub 已部分集成**：v0.3.0 作为 devDependency，有 `design:lint` 脚本，有本地 DESIGN.md
2. **CLI 功能完整**：lint（含 WCAG AA 对比度检查）/ diff / export（Tailwind v3/v4 + DTCG）
3. **程序化 API 可用**：`@google/design.md/linter` 可直接被 AgentHub 工具系统消费
4. **Tailwind v4 完美兼容**：AgentHub 用 Tailwind v4，DESIGN.md 的 `export --format css-tailwind` 输出 v4 格式
5. **最大缺口**：运行时动态转换（lint/export/diff 只在开发时使用，未集成到运行时工作流）

### taste-skill
1. **极高集成潜力**：64.7K Stars，生态成熟，规则体系完整
2. **SKILL.md 格式与 Agent system prompt 天然契合**
3. **三旋钮机制**（VARIANCE/MOTION/DENSITY）是绝佳的 UI 交互点
4. **GSAP 动效规则**可直接利用 AgentHub 已有的 GSAP 依赖
5. **stitch-skill**已有与 DESIGN.md 的交叉互操作先例
6. **最大缺口**：AgentHub 无 taste-skill 任何引用，当前风格指南输出是纯文本

## 推荐行动路线

```
Week 1:   [P0] taste-skill 三旋钮 UI + Agent prompt 注入
          [P0] taste-skill SKILL.md 前置注入 ag_frontend / ag_designer
Week 2:   [P1] DESIGN.md Agent 工具化（lint/diff/export 工具）
          [P1] DESIGN.md → Tailwind v4 实时转换
Week 3:   [P2] DESIGN.md 差异对比 UI
          [P2] Stitch-skill + DESIGN.md 双输出
Week 4+:  [P3] taste-skill 作为内置 Skill 插件
```

## 代码改动清单摘要

| 文件 | 改动 | 优先级 |
|------|------|--------|
| `src/components/TasteControls.tsx` | 🆕 新增三旋钮 UI 组件 | P0 |
| `src/server/builtin-agents.ts` | ✏️ `ag_designer` prompt 增加 taste-skill 规则 | P0 |
| `src/server/agent-runner.ts` | ✏️ `buildAdapterInput` 注入品味参数 | P0 |
| `src/stores/app-store.ts` | ✏️ 新增 `tasteSettings` 状态 | P0 |
| `src/server/tools/design-tools.ts` | 🆕 新增 lint/diff/export 工具 | P1 |
| `package.json` | ✏️ `@google/design.md` 移入 dependencies | P1 |
| `src/components/DesignSystemEditor.tsx` | 🆕 DESIGN.md 编辑 + 实时预览 | P1 |
| `src/components/DesignDiffViewer.tsx` | 🆕 设计 token 差异对比 | P2 |
| `src/server/tools/design-tools.ts` | ✏️ 新增 stitch-export 工具 | P2 |
| `src/components/settings-design.tsx` | 🆕 管理页面品味预设 | P3 |

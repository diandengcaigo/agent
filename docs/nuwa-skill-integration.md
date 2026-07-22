# 女娲.skill 深度分析 + AgentHub 集成方案

> 分析日期: 2026-07-18 · 来源: alchaincyf/nuwa-skill (28,226⭐)

---

## 一、女娲是什么

女娲.skill 是一个**人物思维框架蒸馏系统**。输入人名→自动调研→提炼心智模型→生成可运行的 agent skill。

核心价值不是「扮演名人」，而是**捕捉 HOW they think，不只是 WHAT they said**：

- **心智模型** (Mental Models) — 看世界的镜片
- **决策启发式** (Decision Heuristics) — 做判断的直觉规则
- **表达 DNA** (Expression DNA) — 语气/节奏/词汇
- **反模式** (Anti-patterns) — 绝对不会做的事
- **诚实边界** (Honesty Boundaries) — 做不到什么

## 二、Skill 文件格式

每个蒸馏产物是一个自包含的 skill 目录：

```
.perspective/                    # 安装后每个 skill 一个目录
├── SKILL.md                     # 核心：角色定义 + 心智模型 + 回答工作流
├── FIDELITY.md                  # 保真度评分卡（维度/得分/测试记录）
└── references/
    ├── research/                # 6 维度调研底稿
    │   ├── 01-writings.md       # 著作与系统思考
    │   ├── 02-conversations.md  # 长对话与即兴思考
    │   ├── 03-expression-dna.md # 碎片表达与风格 DNA
    │   ├── 04-external-views.md # 他者视角与批评
    │   ├── 05-decisions.md      # 决策记录与行动
    │   └── 06-timeline.md       # 人物时间线
    └── sources/                 # 一手素材
```

### SKILL.md 格式

YAML frontmatter + Markdown 正文：

```yaml
---
name: naval-perspective
description: |
  Naval Ravikant的思维操作系统。基于著作、播客、推文、决策记录和外部批评的深度调研。
  触发词：用Naval的视角、Naval模式、lever/specific knowledge/欲望等概念相关提问。
---
```

正文结构：
1. **角色扮演规则** — STOP(首次免责) / EXIT TRIGGER(退出关键词) / 角色硬规则
2. **回答工作流** — Agentic Protocol：问题分类→研究(WebSearch)→回答
3. **心智模型** — 5个核心模型，每个含跨域验证+局限
4. **CHECKPOINT** — 关键节点自检清单
5. **失败模式与 Fallback 树** — if-then-then 三段式
6. **诚石边界** — 告知 Skill 的局限
7. **附录/信息源**

## 三、与 AgentHub 现有 skill 体系对比

| 维度 | AgentHub (agent_skills) | 女娲 (nuwa-skill) |
|------|------------------------|-------------------|
| **技能格式** | DB 表 (agentSkills)，内联 content | 文件目录 (SKILL.md + FIDELITY.md + references/) |
| **使用方式** | 运行时关键词匹配 → 注入 system prompt | 角色扮演模式，激活后完全替代 agent 人格 |
| **内容规模** | 短文本 (2k token 上限) | 长篇 (Naval 的 SKILL.md ~600 行) |
| **触发机制** | Jaccard 语义匹配 + 关键词 | 触发词列表 + 上下文判断 |
| **安装方式** | API + UI 导入/导出 | 复制到 `.claude/skills/` 目录 |
| **运行时** | AgentHub 内置 agent-runner | Claude Code / Codex / Hermes / Cursor 等 50+ |
| **审核机制** | 无 | FIDELITY.md 保真度评分 (SkillLens 方法论) |
| **生态** | 私有 DB | 开源 Skill 协议，awesome-nuwa 集合 |

## 四、集成方案

### Phase 1 — 兼容加载（低难度，高收益）

让 AgentHub 能加载和使用 `*.perspective` 格式的角色 skill：

| 改动 | 文件 | 说明 |
|------|------|------|
| 新增 `perspective-skill-parser` | `src/server/perspective-skill-parser.ts` | 解析女娲 SKILL.md 格式，提取角色规则/心智模型/触发词 |
| 扩展 `agentSkills` schema | `src/db/schema.ts` | 加 `format: 'agenthub' | 'nuwa-perspective'` 字段 |
| 扩展导入 API | `src/app/api/agent-skills/import/route.ts` | 支持 ZIP 目录导入（SKILL.md + FIDELITY.md + references/） |
| 运行时识别 | `agent-runner-runtime.ts` | detect nuwa-perspective 格式 → 用完整角色替代 system prompt |

### Phase 2 — 角色激活模式（中难度）

| 改动 | 说明 |
|------|------|
| Agent 编辑对话框加「角色模式」开关 | 激活后 agent 以第一人称角色响应 |
| STOP/EXIT 协议 | 首次激活显示免责，退出关键词切回正常 |
| FIDELITY 评分展示 | 在 skill 详情页显示保真度评分卡 |

### Phase 3 — 集成"造 Skill"能力（高难度）

利用女娲的蒸馏流程，在 AgentHub 内输入人名→自动生成 perspective skill：
- 多 Agent 并行调研 (6 维度)
- 自动生成 SKILL.md + FIDELITY.md
- 直接在 AgentHub 中激活使用

## 五、建议优先级

| 优先级 | 行动 | 工作量 | 收益 |
|:------:|------|:------:|:----:|
| **P0** | 兼容加载：解析 SKILL.md 格式 + ZIP 导入 | 1 天 | 所有现有 perspective skill 可用 |
| **P1** | 角色激活模式：STOP/EXIT/角色规则注入 | 1 天 | 沉浸式角色对话 |
| **P2** | FIDELITY 评分展示 + 编辑 UI | 1 天 | 用户知道 skill 质量 |
| **P3** | 本地"造 Skill" — 集成女娲蒸馏流程 | 3-5 天 | 创造新角色 skill |

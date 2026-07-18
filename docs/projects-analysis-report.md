# 13 个项目分析报告

> 开物引擎 v3.26 · 分析调研（规模八）
> 分析日期: 2026-07-18

---

## 一、项目总览矩阵

| # | 项目 | ⭐ Stars | 类别 | 技术栈 | 活跃度 | 与 AgentHub 关联 |
|---|------|---------|------|--------|--------|-----------------|
| 1 | **ECC** | **230,763** | Agent 框架扩展 | JS/Rust/Python | 🔥 极高 | **高** — skills/hooks/MCP 系统直接对应 |
| 2 | **vibe-kanban** | **27,431** | Agent Kanban 平台 | Rust/Node | ⛔ 🪦 已停止 | **高** — 功能路线最接近，但已 sunset |
| 3 | **DESIGN.md** | 26,026 | UI 设计规范格式 | TypeScript | ✅ 活跃 | **高** — UI token 规范化，可导出 Tailwind |
| 4 | **Rowboat** | 16,611 | 桌面 AI 同事 | TypeScript | 🔥 极高 | **中** — 知识图谱模型可借鉴 |
| 5 | **Claudian** | 14,150 | AI 嵌入 Obsidian | TypeScript | 🔥 极高 | **中** — Obsidian 生态集成 |
| 6 | **Obsidian Git** | 11,582 | 笔记版本控制 | TypeScript | 🔥 极高 | **低** — 通用工具 |
| 7 | **taste-skill** | 64,729 | AI 前端审美规则 | JavaScript | 🔥 极高 | **高** — UI 品味规则可注入 AgentHub |
| 8 | **agency-agents** | 132,585 | 角色化 Agent 库 | Shell/Markdown | 🔥 极高 | **中** — 角色定义理念可参考 |
| 9 | **AgentsMesh** | 2,282 | Agent 工作力平台 | Go/Rust | 🔥 极高 | **高** — 与 Mesh 模块直接对标 |
| 10 | **BRAT** | 1,555 | Obsidian 插件管理 | TypeScript | ✅ 稳定 | **低** — Obsidian 工具 |
| 11 | **Terminal** | 905 | Obsidian 终端 | TypeScript | ✅ 稳定 | **低** — Obsidian 工具 |
| 12 | **Kangentic** | 60 | Agent Kanban 桌面 | TypeScript/Electron | ✅ 活跃 | **中** — Workers 页面参考 |
| 13 | **ChatCollab** | 1 | 人-AI 协作 | Python/Docker | ⛔ 已停滞 | **低** — POC 级别 |

---

## 二、按关联度分级

### P0 — 强关联，可直接借鉴或集成

**1. ECC (Everything Claude Code)** ⭐230K
- 261 个预置 skills，分类 + 安装 profile + 运行时 hooks
- 框架内省层（introspection）、安全扫描器（AgentShield）
- 跨框架支持（Hermes/Claude/Codex/Cursor）
- **AgentHub 借鉴点**: skill 管理系统、MCP 配置模式、框架间适配层

**2. AgentsMesh** ⭐2.2K
- 控制面/数据面分离（gRPC+mTLS + Relay 集群）
- Runner 集群调度、Autopilot 自愈、workspace 隔离
- Mesh & Channels 协作拓扑
- **AgentHub 借鉴点**: 与已有的 Mesh 模块直接对标，调度 + 隔离 + 自愈方案

**3. DESIGN.md** ⭐26K
- YAML+Markdown 格式定义 UI tokens（色彩/字体/间距/圆角）
- CLI: lint（WCAG AA 对比度）/ diff（版本 diff）/ export（Tailwind/DTCG）
- **AgentHub 借鉴点**: 引入 DESIGN.md 统一 AgentHub 前端 token，导出 Tailwind 配置

**4. taste-skill** ⭐64.7K
- "Anti-Slop" 前端品味规则，注入 AI 代码生成
- SKILL.md 便携格式，Vercel Agent Skills 生态
- **AgentHub 借鉴点**: 引入品味规则提升 AI 生成 UI 质量

---

### P1 — 中等关联，部分功能可参考

**5. Rowboat** ⭐16.6K
- 知识图谱记忆模型（GraphRAG）
- 原生桌面集成（邮件/浏览器/会议）
- MCP 工具集成 + 后台 agent 编排
- **借鉴点**: 持久化知识图谱、本地优先数据模型

**6. vibe-kanban** ⭐27.4K（⚠️ 已宣布停止维护）
- 最成熟的 coding agent Kanban（10+ agent CLI）
- Workspace 隔离、内联 diff review、PR 创建
- **教训**: 产品方向验证但商业化受阻
- **借鉴点**: workspace 隔离模式、agent 切换体验

**7. Kangentic** ⭐60
- 桌面 Agent Kanban（Electron），11种 CLI
- Git worktree 隔离、MCP 工具、成本分析
- **借鉴点**: 轻量看板参考，与 AgentHub Workers 页定位重叠

**8. agency-agents** ⭐132K
- 50+ 角色 × 12 部门，Markdown 声明式
- 15+ 工具支持（Claude/Codex/Gemini/OpenCode 等）
- **借鉴点**: 角色定义格式、Agent 模板体系

**9. Claudian** ⭐14K
- Agent 嵌入笔记工作流，Vault 即工作目录
- Plan Mode（先调研→再执行）、@mention 引用
- **借鉴点**: Plan Mode 流程、Vault 集成模式

---

### P2 — 工具参考

- **Obsidian Git** (11.5K) — Git 版本控制模式
- **BRAT** (1.5K) — 插件测试部署流程
- **Terminal** (905) — Obsidian 终端集成

### P3 — 低关联

- **ChatCollab** (1⭐) — 已停止，POC 级别

---

## 三、关键发现

### 3.1 范式划分

| 范式 | 代表项目 | 数量 |
|------|---------|:----:|
| **Agent 框架/技能系统** | ECC, agency-agents | 2 |
| **Agent 编排/Kanban** | vibe-kanban, Kangentic, AgentsMesh | 3 |
| **桌面 AI 同事** | Rowboat | 1 |
| **UI 设计规范** | DESIGN.md, taste-skill | 2 |
| **Obsidian 生态** | Claudian, Obsidian Git, BRAT, Terminal | 4 |
| **人-AI 协作** | ChatCollab | 1 |

### 3.2 与 AgentHub 的竞争/互补关系

```
直接竞品:    AgentsMesh (Mesh 模块对标)
             vibe-kanban (已停止)
功能重叠:    ECC (skill 系统)
             Kangentic (Workers 看板)
工具补充:    DESIGN.md (UI token 规范化)
             taste-skill (前端品味注入)
生态互补:    Claudian (Obsidian 集成)
             Rowboat (知识图谱记忆)
```

### 3.3 建议行动项

| 优先级 | 行动 | 参考项目 | 预期效果 |
|--------|------|---------|---------|
| **P0** | 将 DESIGN.md 引入 AgentHub 前端，统一 UI token | DESIGN.md | AI 生成界面风格一致 |
| **P0** | 引入 taste-skill 品味规则到前端生成 prompt | taste-skill | 提升 UI 视觉质量 |
| **P1** | 参考 AgentsMesh 的 Runner 调度 + Autopilot 增强 Mesh | AgentsMesh | Workers 调度自愈 |
| **P1** | 参考 ECC 的 skill 管理 UI 改进 AgentHub skills 面板 | ECC | 技能管理 UX 提升 |
| **P1** | 评估 Claudian 的 Plan Mode 是否适用于 Orchestrator | Claudian | 计划复审流程 |
| **P2** | 参考 Rowboat 知识图谱增强记忆层 | Rowboat | 跨会话记忆 |

---

## 四、Git 证据

本次分析由开物引擎 v3.26 执行，未产生代码变更，纯分析调研。Memory 记录「开物阶段|项目分析|需求分析|完成|13个GitHub/Obsidian项目调研」。

*报告由开物引擎 v3.26.0 自动生成 · 方法: 敏捷 · 质量: 正式生产级 · 规模八（分析调研）*

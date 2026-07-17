---
title: Agent 平台参考项目彻底分析
aliases:
  - Agent Platform Reference Analysis
  - AgentHub 外部项目分析
date: 2026-07-17
status: complete
source_commit: 68dcfb33d5c365b46597335529637b049362ef54
tags:
  - agenthub
  - research
  - architecture
  - agents
  - open-source
---

# Agent 平台参考项目彻底分析

> [!summary] 结论
> AgentHub 不应把九个项目整体安装后拼成产品。正确路径是继续保持 AgentHub 为唯一产品壳、领域模型和运行时，按边界吸收六类机制：ECC 的能力包与生命周期契约、Rowboat 的本地知识整理、Kangentic/Vibe Kanban 的任务执行座舱、ChatCollab 的人机协作协议、DESIGN.md/taste-skill 的设计治理、AgentsMesh 的远期 runner 控制平面。近期唯一适合直接试点的外部工具是版本锁定的 DESIGN.md CLI；其余以设计模式、数据契约和验收用例方式内化。

## 1. 分析范围与方法

本报告分析以下九个项目，并与 [[openspec/project|AgentHub OpenSpec Project]]、[[OVERVIEW|AgentHub Overview]] 及当前代码基线对照：

1. [ECC / Everything Claude Code](https://github.com/affaan-m/ECC)
2. [Rowboat](https://github.com/rowboatlabs/rowboat)
3. [ChatCollab 论文](https://arxiv.org/html/2412.01992v1)与 [GitHub 组织](https://github.com/ChatCollab)
4. [DESIGN.md](https://github.com/google-labs-code/design.md)
5. [taste-skill](https://github.com/Leonxlnx/taste-skill)
6. [agency-agents](https://github.com/msitarzewski/agency-agents)
7. [Kangentic](https://github.com/Kangentic/kangentic)
8. [AgentsMesh](https://github.com/AgentsMesh/AgentsMesh)
9. [vibe-kanban](https://github.com/BloopAI/vibe-kanban)

证据采集截止到 **2026-07-17**。方法包括：

- 读取官方仓库 README、许可证、架构文档、配置清单和关键源码。
- 读取 GitHub API 的维护时间、发布、issue、star 与 fork 快照；这些热度数字会持续变化，只用于判断生态活跃度，不作为技术质量结论。
- 对 ChatCollab 使用论文正文，而不是仅依赖仓库说明。
- 对 vibe-kanban 同时核对官方停止运营公告，区分“本地开源代码仍可用”和“原团队不再提供持续产品服务”。
- 将外部机制与 AgentHub 当前项目、任务、审批、审计、记忆、技能、适配器、桌面端和移动端能力逐项对照。

外部仓库取证提交如下，便于复核时固定语境：

| 项目 | 取证提交 |
|---|---|
| ECC | `ed387446052dfbc6b52de149406b70efa65edc59` |
| Rowboat | `826bce90ad1aad88357ff47c429b4b5bfdfec347` |
| ChatCollab-v2 | `a59945b3636632d0fb883081d388bb8c97480d6f` |
| DESIGN.md | `bde692f2bc92ef7fdd0cf277b2704ab074b70efd` |
| taste-skill | `7b3782a65f89eb53ab67af4ac40b689704e5a876` |
| agency-agents | `86a6695d4cee1c9720e2be4fd8ae007f9b6d96ae` |
| Kangentic | `6ac62d01250eaef46c6963626118a32f253fc031` |
| AgentsMesh | `efe946a18d9b908b9419f9c3a2be28b2799f3a70` |
| vibe-kanban | `4deb7eca8f381f7cbc1f9d15515a9ab8f8009053` |

## 2. 执行摘要

### 2.1 项目快照

| 项目 | 核心类型 | 维护/成熟度快照 | 许可证边界 | 对 AgentHub 的处置 |
|---|---|---|---|---|
| ECC | 跨 harness 能力包与操作系统 | 高速发展，约 23 万 stars，v2.0.0 | MIT | 借鉴 manifest、profile、hook、状态与来源证明，不整体接入 |
| Rowboat | local-first AI coworker 与知识图 | 活跃，约 1.65 万 stars，v0.7.5 | Apache-2.0 | 借鉴知识整理、来源准入、可恢复 turn log，不复制完整工作台 |
| ChatCollab | 人类与 Agent 同席协作研究 | 研究原型，小规模 GitHub 生态 | 仓库未稳定声明许可证 | 只借鉴协作协议和分析模型，不依赖代码 |
| DESIGN.md | Agent 可读设计系统规范 | Alpha，约 2.6 万 stars，v0.3.0 | Apache-2.0 | 近期直接试点，锁版本并在 CI lint |
| taste-skill | 前端 anti-slop 生成规则 | 活跃，约 6.4 万 stars，无正式 release | MIT | 作为特定页面的评审清单，不全局强制 |
| agency-agents | 角色化 Agent 目录与分发器 | 大型目录，约 13.2 万 stars | MIT | 借鉴 persona schema 和多工具 renderer，禁止批量导入 |
| Kangentic | 本地 Kanban Agent 执行座舱 | 很活跃但生态小，v0.30.0 | AGPL-3.0 | 任务执行 UX 的首要参考，不作为产品依赖 |
| AgentsMesh | 企业级 runner fleet 与控制平面 | 快速迭代，约 2,300 stars，nightly | BSL 1.1，生产受限至 2030-02-28 | 仅做远期架构参考，禁止直接复制受限代码 |
| vibe-kanban | Coding Agent Kanban 与 review | 原公司已停止运营，社区维护 | Apache-2.0 | 作为冻结样本研究，不建立长期依赖 |

### 2.2 总体判断

九个项目不是同一层的竞争品，而是覆盖了六个不同层面：

```mermaid
flowchart TB
  U["AgentHub 产品入口"] --> C["项目、任务、审批、审计、记忆"]
  C --> H["能力包与 Harness 适配"]
  C --> W["任务执行座舱"]
  C --> K["知识与长期记忆"]
  C --> X["人机协作协议"]
  C --> D["设计治理"]
  C --> R["Runner 与隔离执行"]
  H -. "ECC / agency-agents" .-> H
  W -. "Kangentic / vibe-kanban" .-> W
  K -. "Rowboat" .-> K
  X -. "ChatCollab" .-> X
  D -. "DESIGN.md / taste-skill" .-> D
  R -. "AgentsMesh" .-> R
```

AgentHub 已经拥有大部分平台核心：项目工作区、结构化任务、依赖和租约、审批、审计事件、恢复决策、provider 适配器、技能管理、记忆 fabric、桌面和移动入口。因此缺口主要不是“再造一个 Agent 平台”，而是把现有能力组织成更清晰的 **能力供应链、执行座舱、知识整理与设计治理**。

## 3. 逐项目分析

### 3.1 ECC / Everything Claude Code

#### 定位与结构

ECC 将 Agent 工程能力组织为 `agents`、`skills`、`commands`、`hooks`、`rules`、`mcp-configs`、安装 profile、schema 和 harness adapter。它不是普通提示词合集，而是试图把同一套工作方法分发到 Claude Code、Codex、Cursor、Gemini、OpenCode 等工具。

其架构中最有价值的部分是：

- **Manifest 与安装 profile**：`minimal`、`core`、`developer`、`security`、`research`、`full` 等 profile 显式声明模块组合。
- **生命周期 hook**：围绕 `SessionStart`、`PreToolUse`、`PostToolUse`、`PreCompact`、`Stop`、`SessionEnd` 建模，并区分 `minimal`、`standard`、`strict` 执行强度。
- **状态存储 schema**：统一描述 session、skill run、skill version、decision、install state、governance event 和 work item。
- **跨 harness 合规说明**：明确区分 Claude Code 原生 hook、Codex 指令支持和其他工具的 adapter 支持，避免把“可安装”夸大为“原生等价”。
- **供应链意识**：安装来源、MCP 配置、secret 和本地端口有独立安全说明。

#### 优点

- 能力目录、安装和执行边界相对完整，适合参考为 AgentHub 的“能力包”抽象。
- 把技能版本、运行记录、决策与治理事件纳入 schema，符合 AgentHub 的审计和 provenance 方向。
- 对不同 harness 的能力差异有书面契约，比简单复制 prompt 更可靠。

#### 局限与风险

- 体量和变化速度很高，安装全部能力会增加上下文污染、重复规则和供应链面。
- 生命周期 hook 并非跨工具等价；Claude Code 的原生事件不能直接假定在 Codex 或 Cursor 中存在。
- 项目热度极高但主要由少数维护者驱动，star 不能替代兼容性验证。
- ECC 是运行时增强层，不提供 AgentHub 所需的项目、租户、审批、审计和产品工作流。

#### AgentHub 决策

**采纳模式，不采纳整套运行时。** 建议为 AgentHub 定义 `CapabilityPack`：包含 manifest、兼容 harness、权限、生命周期触点、版本、来源、校验摘要和安装 profile。每次运行写入已有 provenance/audit，而不是另建 ECC 状态库。

### 3.2 Rowboat

#### 定位与结构

Rowboat 是 local-first AI coworker，把邮件、会议、Slack 和对话整理成可编辑 Markdown 知识图，同时提供邮件、浏览器、会议记录、code mode、定时/background agent 和 MCP 集成。

最值得关注的是其 knowledge graph builder 与 turn runtime：

- 每个来源文件独立处理，降低不同来源相互污染。
- 用 mtime 与内容 hash 组合追踪增量状态。
- 每日 `note_curation` 执行“园丁”流程：压缩旧 activity、提升重复事实、标记陈旧事项、限制单次修改笔记数并保留版本历史。
- owner identity 被显式注入，避免把用户本人误建模为外部联系人。
- turn 以 append-only JSONL 持久化，先记录 durable intent 再执行 side effect，支持 deterministic replay、暂停和恢复。

#### 优点

- 本地 Markdown 是透明、可编辑、可迁移的数据层，与当前 Obsidian 留存路径高度兼容。
- 知识整理不只是向量检索，还包含时间衰减、事实提升、任务休眠和来源准入。
- turn runtime 强调恢复和副作用顺序，与 AgentHub checkpoint/recovery 模型相容。

#### 局限与风险

- 产品面非常宽，直接嵌入会与 AgentHub 桌面、会话、记忆和集成层重复。
- 仓库部分设计文档明确标注“设计完成但尚未实现”，不能把文档全部视为已交付能力。
- 邮件、会议和企业协作数据引入隐私、保留期限和访问控制问题。
- 自动 curation 会修改知识，需要可追溯 diff、撤销和人工确认策略。

#### AgentHub 决策

**优先借鉴知识治理，不接入完整 coworker。** 在现有 memory fabric 上增加 source admission、curation proposal、知识 diff、时间衰减与版本历史。Obsidian 继续作为人可读镜像，不作为唯一运行时数据库。

### 3.3 ChatCollab

#### 定位与研究结果

ChatCollab 研究人类和多个 AI Agent 如何在 Slack 中以平等参与者协作。管理员定义角色，Agent 根据共享事件时间线决定发送消息、上传文件或保持静默；论文还用行为 codebook 分析参与模式。

论文报告的核心证据包括：

- 8 个条件、每个条件 3 次运行，共 237 条消息。
- 人类与 LLM 编码的一致率为 78.1%，Cohen's kappa 为 72.9%。
- 定向角色提示相对 control 产生更多 opinion、suggestion 和 orientation 行为。
- 实验规模最多约 5 个 AI 加 1 个人类，任务和用户研究范围有限。

#### 优点

- 把人类和 Agent 统一建模为 participant，而不是把人类仅作为审批按钮。
- 角色可以按协作需要变化，适合 AgentHub 的 agent/persona 与项目成员模型。
- 中央事件时间线可支持协作分析、参与度和角色行为评估。

#### 局限与风险

- 研究规模小、Slack-only、持续轮询事件成本高，不能直接证明企业规模有效。
- GitHub 原型规模小且许可证状态不稳定，不适合代码依赖。
- 管理员查看“内部推理”的做法不应被复制。AgentHub 应展示理由摘要、证据、工具调用和决策记录，而不是暴露隐藏 chain-of-thought。

#### AgentHub 决策

**只采纳协议思想。** 统一 Human/Agent participant、role contract、mention/assignment 和 collaboration event；在审计层增加可解释的协作指标，但避免对个人进行不透明绩效评分。

### 3.4 DESIGN.md

#### 定位与结构

DESIGN.md 用 YAML front matter 描述 colors、typography、rounded、spacing 和 components，用 Markdown prose 解释视觉意图、正反例与边界。CLI 支持 `lint`、`diff`、`export` 和 `spec`，可导出 Tailwind v3、Tailwind v4 CSS 与 W3C DTCG token。

其关键理念不是“更多 token”，而是：

- prose 比孤立精确值更能表达设计意图。
- 具体参考优于“现代、简洁”等空泛形容词。
- negative constraints 能明确禁止视觉漂移。
- 规范允许扩展 motion、iconography 等自定义章节。

#### 优点

- 同时对人和 Agent 可读，正好解决多代理生成 UI 时的视觉漂移。
- lint/diff 可进入 CI，使设计文档从参考材料变成可验证契约。
- 格式轻量，可与现有 OpenSpec、组件库和 Tailwind token 共存。

#### 局限与风险

- 当前处于 Alpha，格式可能变化，必须锁定 CLI 版本。
- 它只描述“应该长什么样”，不验证交互行为、响应式、可访问性和业务状态完整性。
- Windows PowerShell 中带点的命令名有冲突风险，需使用项目提供的无点 alias 或通过包管理器脚本调用。

#### AgentHub 决策

**近期直接试点。** 新增根级 `DESIGN.md`，从当前真实 UI 提取约束，不凭空重设计；锁定 `@google/design.md` 版本，加入 lint 门禁，并保留现有组件测试、浏览器验证和 accessibility 检查。

### 3.5 taste-skill

#### 定位与规则

taste-skill 是面向 landing page、portfolio 和 redesign 的 anti-slop 前端技能。它要求先识别页面类型、受众、氛围和现有设计系统，再控制 variance、motion、density 三个设计旋钮；同时反对无差别紫色渐变、玻璃卡片、同质化字体和模板化 hero。

#### 优点

- 对排版、布局、色彩、动效、响应式和状态完整性有可执行的审美纪律。
- 强调已有设计系统优先，能减少 Agent 自由发挥导致的漂移。
- 明确涵盖 loading、empty、error、disabled 等状态和基础可访问性。

#### 局限与风险

- 项目自己明确不适用于 dashboard、data table 和复杂多步骤产品流。
- 审美规则具有情境性，盲目全局应用会损害 AgentHub 高密度操作台效率。
- 无正式 release，更新追踪和规则稳定性弱于 DESIGN.md。

#### AgentHub 决策

**转译成场景化 checklist。** 仅用于 landing、空状态、重设计探索和营销页面；任务管理、审计、审批等密集页面以产品信息架构和现有设计系统为准。稳定规则可写入 DESIGN.md 的 prose/negative constraints。

### 3.6 agency-agents

#### 定位与结构

agency-agents 提供约 270 个角色文件，覆盖 17 类岗位，并通过安装器分发到 Claude、Codex、Gemini、Cursor、OpenCode、Aider、Hermes 等多种工具。角色文件通常包含 identity、mission、critical rules、deliverables、workflow、template、communication style、learning 和 success metrics。

安装体系的关键价值在于：

- `tools.json` 声明不同工具的格式、安装类型、scope 和目标目录。
- renderer/converter 将统一 persona 生成工具特定格式。
- parity check 用于防止某个工具目标遗漏角色或字段。

#### 优点

- 展示了 persona catalog、跨工具分发和一键安装的完整产品形态。
- 角色 deliverable 与 success metric 可以转化为 AgentHub 可验证的任务模板。
- schema 化后可与技能、权限和项目角色组合。

#### 局限与风险

- 大量 persona 包含过时或过度具体的技术建议。例如样例中的 React memoization 建议可能与 AgentHub 的 React Compiler 约束冲突。
- 角色文字很长，批量安装会造成上下文膨胀、冲突和不可审计的行为差异。
- persona 不能替代工具权限、数据边界、任务契约和验收标准。

#### AgentHub 决策

**借鉴目录和 renderer，不导入角色全集。** AgentHub persona 应有版本、owner、适用项目、能力引用、权限上限、输出 schema、验收规则和来源证明；任何导入都必须 lint、diff 和人工批准。

### 3.7 Kangentic

#### 定位与结构

Kangentic 是 Electron 本地桌面 Kanban，通过 backlog、优先级和 Plan/Execute/Review 列驱动 Agent。它集成 git worktree、终端、浏览器、diff review、MCP、持久会话、交接上下文、成本分析和本地语义记忆。

其执行链路清晰：任务卡移动后先更新 UI/DB，再由 transition engine 运行 action chain，创建 worktree、启动 PTY，并持续刷新 Agent 状态。Electron main 负责数据库、PTY、git、文件和 IPC，renderer 通过 contextBridge 使用受控能力。

#### 优点

- 最接近 AgentHub 所需的“任务卡 -> Agent 执行 -> 进度 -> Review -> 合并”操作路径。
- 每列可绑定权限、模型和动作，能把工作流状态转成执行策略。
- MCP mutation tool 区分 read-only/idempotent，并在 plan mode 对修改操作进行确认。
- worktree 隔离、handoff、终端和浏览器注释构成完整 coding-agent cockpit。

#### 局限与风险

- 社区规模仍小，快速版本迭代意味着 IPC、数据库和工作流契约可能变化。
- Electron 主进程和 typed IPC 面很大，整体复用会引入高耦合。
- AGPL-3.0 与 AgentHub 同属强 copyleft 方向，但直接合并仍需处理 attribution、来源边界和长期维护责任。
- 它偏本地控制台，不提供 AgentHub 已有的平台治理、跨组织和审计深度。

#### AgentHub 决策

**作为近期 UX 首要参考。** 在 AgentHub 现有 task、lease、checkpoint、approval、audit 和 desktop 基础上补齐一等的 task cockpit；不要把 Kangentic 作为嵌入式子应用。

### 3.8 AgentsMesh

#### 定位与结构

AgentsMesh 面向大规模 agent workforce。其核心对象是 Runner、AgentPod 和 Workspace：Runner 在自有基础设施运行，AgentPod 封装 PTY、git worktree 和流，Workspace 隔离代码与凭据。控制平面通过 gRPC+mTLS 管理 Runner，终端字节通过 stateless Relay 传输；上层还有 Mesh/Channel、Ticket Kanban、Autopilot 和 Web/Desktop/iOS 客户端。

仓库的 100k runner RFC 提出了组织亲和路由、Redis/PostgreSQL 分层状态和心跳目标，但 RFC 仍是 Draft，应视为设计目标而非已验证规模。

#### 优点

- 控制平面/数据平面分离、mTLS、组织亲和和 runner 自托管是清晰的企业架构样本。
- AgentPod 将 PTY、worktree 和 stream 组合成可调度执行单元。
- 多客户端共享 Rust core 的做法值得 AgentHub 桌面/移动长期参考。

#### 局限与风险

- 技术栈和运维面很大：Go、Rust、Next、Electron、iOS、PostgreSQL、Redis、MinIO、Traefik、证书与迁移。
- 当前 AgentHub 没有证据需要 100k runner 级别架构，提前复制会制造巨大复杂度。
- 根许可证为 BSL 1.1，Additional Use Grant 为 None，Change Date 为 2030-02-28；此前生产使用需要商业授权。个别目录说明不能覆盖根许可证边界。

#### AgentHub 决策

**仅作为远期参考，禁止直接代码依赖。** 当前先定义稳定的 `RunnerProvider`/`ExecutionPod` 边界和单机实现；只有在真实多节点、组织隔离和终端吞吐指标出现后，才演进控制/数据平面。

### 3.9 vibe-kanban

#### 定位与结构

vibe-kanban 是 coding-agent 的 Kanban 规划与审查层，支持 issue 规划、隔离 workspace、多个 Agent session、browser、terminal、notes、diff review、PR/merge 流程和 10+ Agent 切换。Rust workspace 覆盖 server、database、executors、MCP、worktree manager、review、preview proxy、relay 和 Tauri，前端为 React/TypeScript。

它的 workspace 是一个任务的隔离房间，可包含多个仓库和会话；提交、push、merge 需要显式动作；review comment 可汇总后返回 Agent 修复。

#### 优点

- “先规划、再执行、再 diff review、最后合并”的主路径非常明确。
- workspace 与 worktree 隔离降低并行 Agent 相互覆盖的风险。
- review comment 回流 Agent 是闭环质量控制，而不只是展示 diff。

#### 局限与风险

- 官方于 2026-04-10 宣布公司关闭并停止远程服务，项目转为开源社区维护；本地 workspace 可继续使用，但维护连续性不可按原公司承诺评估。
- 大量 opened issues 和停止商业运营提高了长期依赖风险。
- 其模型与 AgentHub 项目/任务/审批模型重叠，整体接入会形成双重状态源。

#### AgentHub 决策

**作为冻结参考样本，不作为依赖。** 可按 Apache-2.0 边界研究具体实现，但产品契约应落在 AgentHub 自身 task/workspace/review 模型上。

## 4. 横向能力矩阵

评分含义：`强` 为项目核心能力，`中` 为可用但非核心，`弱` 为仅有局部机制，`无` 为不在定位内。

| 项目 | 能力包/角色 | 任务执行座舱 | 本地知识 | 人机协作协议 | 设计治理 | Fleet/隔离 | 平台治理 |
|---|---|---|---|---|---|---|---|
| ECC | 强 | 弱 | 中 | 弱 | 弱 | 无 | 中 |
| Rowboat | 中 | 中 | 强 | 中 | 无 | 弱 | 弱 |
| ChatCollab | 中 | 弱 | 弱 | 强 | 无 | 无 | 弱 |
| DESIGN.md | 无 | 无 | 无 | 无 | 强 | 无 | 无 |
| taste-skill | 中 | 无 | 无 | 无 | 强 | 无 | 无 |
| agency-agents | 强 | 弱 | 弱 | 中 | 中 | 无 | 弱 |
| Kangentic | 中 | 强 | 中 | 中 | 弱 | 强（本地） | 中 |
| AgentsMesh | 中 | 强 | 中 | 强 | 弱 | 强（集群） | 强 |
| vibe-kanban | 中 | 强 | 弱 | 中 | 弱 | 强（本地） | 中 |
| AgentHub 当前 | 中 | 中 | 强 | 中 | 弱 | 中 | 强 |

## 5. AgentHub 现状与真实缺口

### 5.1 已有能力，不应重复建设

- 项目优先的信息架构，以及 requirements、architecture、tasks、approvals、artifacts、audit、recovery 等工作面。
- task dependency、lease、checkpoint、recovery decision、provenance 和 release manifest。
- Claude Code、Codex、custom、mock provider 适配器与结构化 stream event。
- skill、agent 的 CRUD/import/export，以及 V8 memory fabric、lineage、conflict 和 semantic search。
- Electron 桌面端、移动 companion、联邦与合规基础。

### 5.2 需要补齐或收敛的能力

| 缺口 | 当前判断 | 对应参考 | 推荐动作 |
|---|---|---|---|
| 机器可验证的设计规范 | 缺失，仓库未发现根级 DESIGN.md | DESIGN.md + taste-skill | 建立真实 UI 派生的规范并加入 lint |
| 跨 harness 能力包契约 | 已有 deterministic skill bundle、V8 Industry Pack manifest/checksum/安装验证和 V9 supply-chain 投影；缺 harness 支持级别、生命周期触点和导入权限摘要 | ECC | 扩展现有 pack/skill 契约，不新增 CapabilityPack 主实体或运行时 |
| Persona 的质量和分发门禁 | 有 agent import/export，但缺统一角色 lint/renderer/parity | agency-agents | schema、版本、权限上限、输出契约、导入 diff |
| 一等任务执行座舱 | 已有 task/workspace/diff 片段，但未形成任务卡到隔离执行再 review 的统一生命周期 | Kangentic + vibe-kanban | 在现有 task/lease/checkpoint 上建立 cockpit |
| 知识自动整理 | 已有 memory fabric，但 source admission、curation proposal、衰减和可撤销 diff 可加强 | Rowboat | 增量 source ledger 与人可审阅 curation |
| 人机协作分析 | 有消息、事件、审批和审计，但 participant/role 行为分析不统一 | ChatCollab | 定义 collaboration event 与透明指标 |
| 多节点 runner 控制面 | 现阶段不是已证实刚需 | AgentsMesh | 先抽象接口，指标触发后再实现 fleet |

## 6. 目标架构与联通方式

“联通”应通过 AgentHub 自有契约完成，而不是让九个项目彼此直接调用：

```mermaid
flowchart LR
  UI["AgentHub Web / Desktop / Mobile"] --> CP["AgentHub Control Plane"]
  CP --> T["Task + Approval + Audit"]
  CP --> P["CapabilityPack Registry"]
  CP --> M["Memory Fabric + Curation"]
  CP --> G["Design Governance"]
  T --> E["Execution Workspace"]
  P --> A["Harness Adapters"]
  E --> A
  A --> L["Local Runner"]
  A -. "future" .-> F["Fleet Runner Provider"]
  T --> O["Obsidian Readable Mirror"]
  M --> O
  G --> CI["CI lint + browser verification"]
```

建议在现有 Industry Pack/skill bundle 上扩展的契约。下列 `capability_pack` 是交换视图，不是新的数据库主实体：

```yaml
capability_pack:
  id: frontend-review
  version: 1.0.0
  provenance:
    source: internal
    digest: sha256:...
  compatibility:
    codex: instruction-backed
    claude-code: native-hooks
  permissions:
    filesystem: workspace-write
    network: denied
  lifecycle:
    - session_start
    - before_tool
    - after_tool
    - session_end
  includes:
    skills: []
    agents: []
    rules: []
  acceptance:
    schema: schemas/frontend-review-output.json
```

实现时必须复用 `IndustryPackCatalogItem`、skill registry、V9 supply-chain projection 和已有 audit/provenance，不允许能力包自行维护第二套不可见状态。

## 7. 采纳决策

### 7.1 可以直接试点

| 项目 | 试点 | 约束 |
|---|---|---|
| DESIGN.md | 根级设计规范、CLI lint、token export | 锁定版本；规范来自当前 UI；不替代行为与 a11y 测试 |

### 7.2 只采纳模式或契约

| 来源 | 采纳内容 | 不采纳内容 |
|---|---|---|
| ECC | manifest、profile、兼容矩阵、生命周期与 provenance | 整套 hooks/skills 安装、第二状态库 |
| Rowboat | source admission、curation proposal、知识 diff、append-only turn 原则 | 邮件/会议/浏览器完整工作台 |
| ChatCollab | participant、role contract、共享协作事件、分析 codebook | Slack-only runtime、隐藏推理暴露 |
| taste-skill | 场景化视觉 checklist 和 negative constraints | dashboard 全局风格强制 |
| agency-agents | persona schema、renderer、parity check | 270 个角色批量导入 |
| Kangentic | transition-driven board、worktree session、review/terminal/browser 联动 | 整个 Electron 应用嵌入 |
| vibe-kanban | workspace 隔离、显式 git action、review comment 回流 | 长期运行时依赖、双状态源 |
| AgentsMesh | RunnerProvider、AgentPod 边界、mTLS/control-data split 原则 | 当前实现、BSL 代码、100k 规模基础设施 |

### 7.3 明确禁止

- 不把所有项目作为 git submodule 或 monorepo package 接入。
- 不同时运行多个项目自己的 task/board/session 数据库并尝试双向同步。
- 不把未经 lint、版本锁定和来源校验的第三方 skill/persona 自动安装到生产环境。
- 不复制 AgentsMesh BSL 代码进入生产实现。
- 不向管理员或审计员暴露模型隐藏 chain-of-thought。
- 不因外部项目 star 高就绕过 AgentHub OpenSpec、权限和审计门禁。

## 8. 分阶段路线图

### P0：治理与契约（近期，低风险）

1. 从现有 UI 和设计文档生成 AgentHub `DESIGN.md`，锁定 CLI 并加入 CI lint。
2. 扩展现有 Industry Pack/skill bundle，增加 `HarnessCompatibility`、生命周期触点、权限摘要和 persona contract；不新增平行 pack 实体。
3. skill/agent 导入增加来源、digest、版本、权限 diff 和人工批准。
4. 设计 task cockpit 的统一状态机，映射现有 task、lease、checkpoint、approval、audit。

验收证据：

- DESIGN.md lint 通过，关键页面浏览器视觉和 a11y 回归通过。
- 同一 capability pack 在 Claude Code/Codex 的支持级别明确，不宣称虚假 parity。
- 导入篡改、digest 不匹配、权限升级能被阻断并写入审计。
- cockpit 状态与后端 canonical task 状态一致，不产生第二状态源。

### P1：执行座舱与知识整理（中期）

1. 实现 task card -> isolated workspace/worktree -> agent session -> diff review -> approval -> merge 的闭环。
2. 终端、浏览器证据、review comment 和 handoff 统一挂在 task execution 上。
3. memory fabric 增加 source ledger、curation proposal、知识 diff、撤销和保留策略。
4. Obsidian 镜像展示研究、开发日志、审计与里程碑，不承载敏感 secret。

验收证据：

- 两个并行任务不能修改同一未隔离工作区；冲突被检测并可恢复。
- 未经显式动作不得 push/merge；审批和 git 结果有审计链。
- curation 每次变更可解释、可 diff、可撤销，并保留来源链接。

### P2：协作分析与 Runner 抽象（需求触发）

1. 建立 Human/Agent participant、role assignment 和 collaboration event。
2. 提供团队级透明指标，如响应延迟、未解决阻塞、handoff 次数和 review 循环，不做黑箱个人评分。
3. 抽象 RunnerProvider/ExecutionPod，先保留 local runner；只有在真实容量指标触发时增加远程 runner。
4. 多节点阶段再引入 mTLS、组织亲和、relay 和控制/数据平面分离。

触发条件：单机并发、终端吞吐、组织隔离或可用性指标连续超出现有架构容量，而不是因为参考项目已有该技术。

## 9. 风险登记

| 风险 | 影响 | 控制措施 |
|---|---|---|
| 第三方 skill/persona 供应链污染 | 越权工具调用、规则注入、secret 泄漏 | 来源 allowlist、digest、签名、静态扫描、权限 diff、人工批准 |
| 许可证误用 | 生产授权或开源义务不清 | 记录 SPDX/根许可证/组件例外；AgentsMesh 仅参考接口 |
| 双状态源 | task、session、board 状态漂移 | AgentHub DB 为唯一 canonical state；外部只读导入或单向迁移 |
| 自动知识整理误改 | 事实丢失或错误提升 | proposal-first、版本历史、来源链接、撤销、敏感类别禁改 |
| 隐私和合规 | 邮件、会议、终端泄漏 | 数据最小化、租户隔离、retention、redaction、审计访问 |
| 隐藏推理暴露 | 安全与模型行为风险 | 只保存理由摘要、证据、tool event 和 decision outcome |
| 过度工程 | 提前建设 fleet 导致交付停滞 | 以容量 SLO 作为远程 runner 启动门槛 |
| 维护连续性 | 外部停止维护或接口变化 | 锁版本、fork-independent contract、无关键运行时依赖 |
| 审美规则误用 | 高密度业务页面可用性下降 | taste-skill 场景白名单，DESIGN.md 由产品目标约束 |

## 10. 衡量指标

### 能力供应链

- 100% 已安装能力包有版本、来源、digest、权限和兼容矩阵。
- 未验证导入和权限升级阻断率为 100%。
- Claude/Codex adapter parity 由测试证明，而非文档声明。

### 任务执行

- task 到隔离 workspace 建立成功率、恢复成功率、review 循环次数可观测。
- 未审批 push/merge 为 0。
- UI 状态、DB 状态、Agent session 状态不一致可被自动检测。

### 知识治理

- 每条整理后的知识可回溯来源和版本。
- curation 撤销成功率为 100%，敏感来源遵守 retention policy。
- 减少重复检索和无效上下文，而不是只追求知识条目数量。

### 设计治理

- DESIGN.md lint、token diff、关键页面视觉回归进入 CI。
- 核心页面覆盖 loading、empty、error、disabled 和 mobile 状态。
- 设计变更有规范 diff 和浏览器验证证据。

## 11. 最终建议

### 推荐优先级

1. **立即做**：DESIGN.md 试点；CapabilityPack/PersonaContract 设计；task cockpit 状态机对照。
2. **随后做**：隔离执行与 review 闭环；Rowboat 风格的可审阅 knowledge curation。
3. **按指标触发**：ChatCollab 风格的协作分析；AgentsMesh 风格的远程 runner 控制平面。
4. **只保留为研究样本**：vibe-kanban 完整运行时、ChatCollab 原型代码、agency-agents 全量角色库。

AgentHub 的优势是已经具备平台级项目、治理、审计和记忆骨架。最有效的演进不是“把九个项目联装”，而是把外部项目中已被验证的机制压缩成 AgentHub 自己可测试、可审计、可替换的契约。这样既能获得能力包、知识图、执行座舱、协作协议和设计治理的收益，也不会把产品命运绑定到外部项目的许可证、维护节奏或数据模型。

### P0 推进记录

- 2026-07-17：新增根级 `DESIGN.md`，从当前 `src/app/globals.css` 与既有 UI OpenSpec 提炼颜色、字体、布局、surface、组件状态、动效和 negative constraints。
- 2026-07-17：锁定 `@google/design.md@0.3.0`，新增 `pnpm design:lint`，并将规范纳入 Obsidian canonical source 镜像。
- 2026-07-17：官方 linter 发现当前 Byte Blue 主按钮组合的对比度为 `4.10:1`，低于普通文本 WCAG AA `4.5:1`；该问题记录在 `docs/validation/2026-07-17-design-governance-pilot.md`，未在文档任务中擅自改变全局品牌色。
- 2026-07-17：完成 CapabilityPack plan-vs-repo 对照。现有 V8 Industry Pack 已覆盖组件引用、版本、manifest hash、checksum、验证、安装和激活，V9 supply-chain 已覆盖来源、provenance、生命周期与 eligibility 投影；因此否决新增平行主实体，后续仅扩展 harness 兼容级别、生命周期触点和导入权限摘要。

## 12. 官方来源

- [ECC repository](https://github.com/affaan-m/ECC)
- [Rowboat repository](https://github.com/rowboatlabs/rowboat)
- [ChatCollab paper](https://arxiv.org/html/2412.01992v1)
- [ChatCollab GitHub organization](https://github.com/ChatCollab)
- [DESIGN.md repository](https://github.com/google-labs-code/design.md)
- [taste-skill repository](https://github.com/Leonxlnx/taste-skill)
- [agency-agents repository](https://github.com/msitarzewski/agency-agents)
- [Kangentic repository](https://github.com/Kangentic/kangentic)
- [AgentsMesh repository](https://github.com/AgentsMesh/AgentsMesh)
- [vibe-kanban repository](https://github.com/BloopAI/vibe-kanban)
- [Vibe Kanban shutdown announcement](https://www.vibekanban.com/blog/shutdown)

## 13. 开物质量门禁

| 门禁 | 结果 | 证据 |
|---|---|---|
| 同步脚本语法 | PASS | `node --check scripts/sync-obsidian-vault.mjs` exit 0 |
| Vault 同步 | PASS | `pnpm obsidian:sync` exit 0，连续同步成功 |
| 源文件与镜像一致性 | PASS | 同步后逐文件计算 SHA-256，源文件与 vault 镜像相等 |
| 报告完整性 | PASS | 九个项目、路线图、风险登记和官方来源检查通过 |
| Obsidian 导航 | PASS | Home、Project Map、Development Log 均包含报告 wikilink |

```text
╔══════════════════════════════════════════════╗
║  此报告由开物引擎 v3.25.0 自动生成           ║
║  方法: 敏捷调研 · 质量: 正式生产级            ║
║  门禁: 5/5 PASS · 测试: 5/5 PASS             ║
║  审查: 总调度、架构分析、质量验证              ║
╚══════════════════════════════════════════════╝
```

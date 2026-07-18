# 五个项目结构化摘要

> 分析日期：2026-07-18
> 数据来源：GitHub API + 各仓库 README

---

## 1. agency-agents — AI 角色化员工库

| 维度 | 内容 |
|------|------|
| **仓库** | [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) |
| **⭐ Stars** | **132,585** | **Forks** 21,707 | **Watchers** 985 |
| **许可证** | MIT | **创建** 2025-10-13 | **最后更新** 2026-07-17 |
| **语言** | Shell（代理文件为 Markdown） | **Open Issues** 96 |
| **用途** | 将不同岗位（前端、后端、设计、销售、营销、安全等）封装成可直接使用的 AI Agent 角色文件。每个 Agent 有独立人格、专业领域、工作流和交付物。 |
| **技术栈** | Shell 脚本（安装/转换）、Markdown（代理定义）、支持 Claude Code / Cursor / Codex / Gemini CLI / OpenCode / Aider 等 15+ 工具。另有原生桌面 App（macOS/Linux/Windows）用于一键浏览和安装。 |
| **核心功能** | ① 50+ 预定义 Agent 角色（工程/设计/营销/销售/安全/测试等 12 个部门） ② 支持 4 种使用方式（App / Claude Code / 直接参考 / 其他工具） ③ 自动安装脚本 + 转换脚本 ④ 桌面 App 提供 GUI 浏览和安装 |
| **活跃度** | ⭐⭐⭐⭐⭐ 极高。日更，社区活跃，Issues 响应快，有 Sponsor 和 PR 欢迎。 |

---

## 2. BRAT — Obsidian 插件 Beta 测试管理器

| 维度 | 内容 |
|------|------|
| **仓库** | [TfTHacker/obsidian42-brat](https://github.com/TfTHacker/obsidian42-brat) |
| **⭐ Stars** | **1,555** | **Forks** 88 | **Watchers** 10 |
| **许可证** | MIT | **创建** 2021-10-01 | **最后更新** 2026-07-12 |
| **语言** | TypeScript | **Open Issues** 9 |
| **用途** | 让 Obsidian 用户可以一键安装、更新和管理**未上架社区商店**的插件和主题（Beta 版），极大简化开发者与测试者的协作流程。 |
| **技术栈** | TypeScript, Obsidian Plugin API |
| **核心功能** | ① 添加 GitHub 仓库路径即可安装 Beta 插件/主题 ② 一键检查更新 + 自动下载和重载 ③ 免去手动建文件夹、下载文件、复制到指定目录的繁琐过程 ④ 支持插件和主题两种类型 |
| **活跃度** | ⭐⭐⭐ 稳定。长期维护项目（近 5 年），Issues 少（9 个），功能成熟，更新节奏稳定。 |

---

## 3. Obsidian Git — Obsidian Git 集成

| 维度 | 内容 |
|------|------|
| **仓库** | [Vinzent03/obsidian-git](https://github.com/Vinzent03/obsidian-git) |
| **⭐ Stars** | **11,582** | **Forks** 599 | **Watchers** 38 |
| **许可证** | MIT | **创建** 2020-10-27 | **最后更新** 2026-07-18 |
| **语言** | TypeScript | **Open Issues** 122 |
| **用途** | 将 Git 版本控制直接集成到 Obsidian 中，支持自动提交、同步、拉取/推送、差异查看、历史浏览等完整 Git 工作流。 |
| **技术栈** | TypeScript, Git CLI, Obsidian Plugin API |
| **核心功能** | ① 定时自动 commit-and-sync（commit + pull + push） ② 启动时自动拉取 ③ **Source Control View**：暂存/取消暂存文件、提交、差异对比 ④ **History View**：浏览提交历史和变更文件 ⑤ **Diff View**：文件版本差异对比 ⑥ **编辑器行级标记**：显示新增/修改/删除行 ⑦ Submodule 支持、GitHub 集成、多分支管理 ⑧ 移动端支持（实验性） |
| **活跃度** | ⭐⭐⭐⭐⭐ 极高。6 年历史的老牌插件，Obsidian 生态最受欢迎的插件之一，几乎日更。Issues 较多（122 个）反映用户基数庞大。 |

---

## 4. Claudian — AI 编码助手嵌入 Obsidian

| 维度 | 内容 |
|------|------|
| **仓库** | [YishenTu/claudian](https://github.com/YishenTu/claudian) |
| **⭐ Stars** | **14,150** | **Forks** 901 | **Watchers** 40 |
| **许可证** | MIT | **创建** 2025-12-05 | **最后更新** 2026-07-18 |
| **语言** | TypeScript | **Open Issues** 97 |
| **用途** | 在 Obsidian 笔记库中直接嵌入 AI 编码代理（Claude Code、Codex、Opencode、Pi 等），使 Vault 成为 Agent 的工作目录，支持文件读写、搜索、Bash、多步工作流。 |
| **技术栈** | TypeScript, Claude Code SDK, Codex JSON-RPC, Opencode RPC, Pi RPC, MCP 协议, Agent Client Protocol (ACP), 10 种语言国际化 |
| **核心功能** | ① **聊天侧栏**：与 Agent 对话，阅读/写入/编辑/搜索笔记 ② **Inline Edit**：选中文本 + 热键直接编辑，支持词级差异预览 ③ **斜杠命令 & Skill 系统**：`/` 或 `$` 调用可复用提示模板 ④ **@mention**：引用 Vault 文件、子 Agent、MCP 服务器、外部目录 ⑤ **Plan Mode**：Agent 先调研再呈现方案，确认后执行 ⑥ **多 Provider**：Claude Code / Codex / Opencode / Pi 可切换 ⑦ **多标签 & 会话历史**：分支、恢复、压缩 ⑧ **MCP 服务器**：通过 stdio/SSE/HTTP 连接外部工具 |
| **活跃度** | ⭐⭐⭐⭐⭐ 极高。2025 年 12 月发布，7 个月即获得 14K+ Stars，几乎日更。Issues 较多（97 个）与快速迭代相匹配。有企业赞助（贝壳找房）。 |

---

## 5. Terminal — Obsidian 内置终端

| 维度 | 内容 |
|------|------|
| **仓库** | [polyipseity/obsidian-terminal](https://github.com/polyipseity/obsidian-terminal) |
| **⭐ Stars** | **905** | **Forks** 101 | **Watchers** 未公开 |
| **许可证** | AGPL-3.0 | **创建** 2022-12-15 | **最后更新** 2026-07-17 |
| **语言** | TypeScript | **Open Issues** 23 |
| **用途** | 在 Obsidian 内部集成控制台、Shell 和终端模拟器，支持多种终端配置文件、外部终端启动和内部嵌入终端。 |
| **技术栈** | TypeScript, Obsidian Plugin API, Python（Windows 可选，用于窗口管理），Bun（构建） |
| **核心功能** | ① 从 Obsidian 启动外部终端 ② 在 Obsidian 面板内嵌入终端模拟器 ③ 内置开发者控制台（全平台可用） ④ 多终端配置文件支持 ⑤ 内置快捷键 ⑥ 自动保存和恢复终端历史 ⑦ 终端内搜索（Find in terminal） ⑧ 保存终端历史为文件 ⑨ 终端外观自定义 ⑩ 丰富集成：Ribbon / 右键菜单 / 命令面板 / 标签页操作 |
| **活跃度** | ⭐⭐⭐ 稳定。3.5 年历史，功能完整成熟，Issues 较少（23 个），更新节奏稳定。社区下载量可观。 |

---

## 综合对比

| 项目 | Stars | 用途类别 | 活跃度 | 技术栈 | 发布至今 |
|------|-------|----------|--------|--------|----------|
| **agency-agents** | **132K** | AI Agent 角色库 | 🔥 极高 | Shell + Markdown | 9 个月 |
| **Claudian** | 14K | AI + Obsidian 集成 | 🔥 极高 | TypeScript + MCP | 7 个月 |
| **Obsidian Git** | 11.5K | Obsidian Git 工具 | 🔥 极高 | TypeScript + Git | 5.7 年 |
| **BRAT** | 1.5K | Obsidian 插件管理 | ✅ 稳定 | TypeScript | 4.8 年 |
| **Terminal** | 905 | Obsidian 终端集成 | ✅ 稳定 | TypeScript + Python | 3.6 年 |

**关键发现：**
1. **agency-agents** 以 132K Stars 遥遥领先，是 AI Agent 领域的现象级项目，半年多即达到顶级开源项目规模
2. **Obsidian 生态三件套**（Git + BRAT + Terminal）覆盖了版本控制、插件 Beta 管理、终端集成三大基础设施需求
3. **Claudian** 增长极快，7 个月 14K Stars，将 AI 编码能力嵌入笔记工作流，定位独特且有企业赞助
4. 所有项目均使用 **TypeScript** 作为主语言（Obsidian 插件生态标准），agency-agents 例外使用 Shell+Markdown 的声明式方案

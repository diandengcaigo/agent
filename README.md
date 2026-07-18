# AgentHub V1 RC

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0B1F2A">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-local--first-044A64?logo=sqlite&logoColor=white">
  <img alt="pnpm" src="https://img.shields.io/badge/pnpm-workspace-F69220?logo=pnpm&logoColor=white">
  <img alt="Status" src="https://img.shields.io/badge/status-V1%20RC-green">
</p>

<p align="center">
  <b>English</b> · <a href="./README.zh-CN.md">简体中文</a>
</p>

> **本地优先 · 多 Agent 项目执行工作台**  
> 把多 Agent 协作做成 IM 群聊体验 —— Agent 是「联系人」，对话是「工作空间」，Orchestrator 是「群里的项目经理」。

AgentHub V1 RC is a **local-first multi-agent project execution workbench**. Instead of treating every agent run as an isolated terminal transcript, AgentHub organizes work around conversations: agents are contacts, a conversation is a workspace, files and artifacts are shared context, and the Orchestrator can split work across multiple agents.

---

## Table of Contents

- [Product Positioning](#product-positioning)
- [Screenshots & Demo](#screenshots--demo)
- [Core Capabilities](#core-capabilities)
- [V1 Scope & Boundaries](#v1-scope--boundaries)
- [Quick Install](#quick-install)
- [Core Pipeline](#core-pipeline)
- [Security Model](#security-model)
- [Feature Flags](#feature-flags)
- [Directory Structure](#directory-structure)
- [Documentation](#documentation)

---

## Product Positioning

AgentHub is a **local-first** developer tool for multi-agent collaboration:

| Property | Value |
|---|---|
| Runtime | Local machine (no cloud dependency) |
| Data Store | SQLite file database (`.agenthub-data/agenthub.db`) |
| Desktop | Electron 33 (DMG / EXE packaging) |
| Mobile | Capacitor companion app (LAN/Tailscale pairing) |
| Architecture | Five-layer: UI → State/Transport → Services → Adapters → Persistence |
| License | AGPL-3.0-only |

**Why local-first?**  
Keep agent execution on your own machine. No hosted service, no data egress. Works with your existing API keys and local files.

---

## Screenshots & Demo

> 🖼️ *Screenshots and demo video coming soon.*

<p align="center">
  <img alt="Conversation View" src="https://via.placeholder.com/800x450/1a1a2e/e0e0e0?text=AgentHub+-+Conversation+View" width="45%">
  <img alt="Artifact Preview" src="https://via.placeholder.com/800x450/16213e/e0e0e0?text=AgentHub+-+Artifact+Preview" width="45%">
</p>

<p align="center">
  <img alt="Orchestrator Task Graph" src="https://via.placeholder.com/800x450/0f3460/e0e0e0?text=AgentHub+-+Task+Graph" width="45%">
  <img alt="Workspace & File Review" src="https://via.placeholder.com/800x450/1a1a2e/e0e0e0?text=AgentHub+-+Workspace+Review" width="45%">
</p>

<p align="center">
  <a href="#"><img alt="Demo Video" src="https://img.shields.io/badge/📺-Watch%20Demo%20Video-blue?style=for-the-badge"></a>
  <a href="#"><img alt="Live Demo" src="https://img.shields.io/badge/🚀-Try%20Live%20Demo-success?style=for-the-badge"></a>
</p>

---

## Core Capabilities

### 💬 IM-Style Conversations
Multi-agent collaboration reimagined as an IM experience — agents are contacts, conversations are workspaces, and the Orchestrator acts as the project manager in the group chat. Supports single/group chat, @mentions, bookmarks, and pinning.

### 🤖 Multi-Agent Orchestration
Orchestrate multiple AI agents — Claude Code, Codex, Custom (OpenAI-compatible), Mock — with DAG-based task planning, conflict detection, and parallel dispatch. Each agent is a reusable skill in your toolbox.

### 📦 Artifact System
Agents produce structured artifacts: `web_app`, `document`, `image`, `ppt`, `code_file`, `diff`. Artifacts render inline — web apps in sandboxed iframes, documents as formatted markdown, slides as a viewer. Version tracking with provenance chains.

### 🛡️ Workspace Sandbox
Every conversation gets an isolated workspace. All file operations are constrained by path confinement, symlink-escape detection, and sensitive-directory protection. High-risk actions pause for user approval with inline diff review.

### 🏗️ V7–V9 Capability Layers
Progressive depth from **V7** (enterprise org & RBAC — multi-tenant organizations, role-based access control, team workspaces) through **V8** (marketplace & ecosystem — skill marketplace, plugin system, agent templates) to **V9** (production operations — queue workers, webhook subscriptions, cron schedules, notification channels). See the [docs/architecture](docs/) hierarchy for detailed coverage.

---

## V1 Scope & Boundaries

### In Scope (V1 Stable)

- IM-style conversations (single/group chat, @mentions, bookmarks, pins)
- Multi-agent support: Claude Code, Codex, Custom (OpenAI-compatible), Mock
- Orchestrator with task planning, DAG dispatch, conflict detection
- Artifact types: `web_app`, `document`, `image`, `ppt`, `code_file`, `diff`
- Workspace sandbox + review-mode file write approval
- Bash command approval & security blacklist
- Artifact versions and preview
- Local deployment preview for static projects
- Electron desktop packaging
- Token usage tracking

### Out of Scope (V1 Hard Freeze)

The following features are **implemented but hidden behind P2 feature flags** and will not be exposed in V1:

| Feature | Status | Flag |
|---|---|---|
| MCP External Tools | Hidden (P2) | `mcpExternalTools` |
| GitHub PR Integration | Hidden (P2) | `githubPr` |
| Worker/Distributed Execution | Hidden (P2) | `workerDistributed` |
| Webhook Subscriptions | Hidden (P2) | `webhook` |
| Cron Schedules | Hidden (P2) | `cron` |
| Notification Channels | Hidden (P2) | `notification` |
| PWA | Hidden (P2) | `pwa` |
| Mobile API | Hidden (P2) | `mobileApi` |

All P2 features are fully implemented in code but disabled by default. They will be enabled in subsequent releases. See [src/config/features.ts](src/config/features.ts) for the complete list and override mechanism (`AGENTHUB_FEATURES` env var).

---

## Quick Install

### Requirements

- **Node.js** v22+ (Node.js 20 is the minimum; v22+ recommended)
- **pnpm** 9+ (enable via [corepack](https://nodejs.org/api/corepack.html))
- macOS or Windows for the desktop app

```bash
# 1. Clone and enter the repo
git clone <repo-url> agenthub
cd agenthub

# 2. Enable corepack and install dependencies
corepack enable
corepack pnpm install

# 3. (Optional) Configure API keys
cp .env.example .env.local
# Edit .env.local with your keys: ANTHROPIC_API_KEY, OPENAI_API_KEY, etc.

# 4. Start development server
corepack pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The app auto-creates the SQLite database and seeds built-in agents on first startup.

### Desktop Development Mode

```bash
corepack pnpm electron:dev
```

### Production Build

```bash
corepack pnpm build
corepack pnpm start
```

---

## Core Pipeline

The primary execution pipeline follows this flow:

```
Project → Task Graph → Run → Approval → Artifact → Preview → Recovery
```

1. **Project** — Create or open a conversation (workspace)
2. **Task Graph** — Orchestrator produces a dispatch plan (DAG of tasks)
3. **Run** — AgentRunner executes each task through the appropriate adapter
4. **Approval** — High-risk actions (file writes, destructive bash) pause for user review
5. **Artifact** — Agents produce structured artifacts (code, web apps, docs, PPTs)
6. **Preview** — Artifacts render inline: iframe sandbox, markdown, slide viewer
7. **Recovery** — Runs can be aborted mid-execution; pending actions are cleaned up

### Data Flow (Single Turn)

```
User message → API Route → AgentRunner → Adapter → StreamEvent → EventBus → SSE → UI Store → Render
```

---

## Security Model

AgentHub assumes **LLM output is untrusted**. All side-effect operations are gated through a multi-layer security model:

| Layer | Mechanism | Description |
|---|---|---|
| **ToolGateway** | Centralized dispatcher | All tool invocations routed through `src/server/tool-gateway.ts` with risk classification, audit, and persistence |
| **Risk Levels** | Low / Medium / High | Low = auto-execute; Medium = user approval; High = approval + risk explanation |
| **File Write Approval** | Pending-writes store | `fs_write` in 'review' mode generates a diff and waits for approve/reject |
| **Bash Approval** | Classify + Wait | `classifyBashApproval()` checks for risky patterns (pkg install, git reset, rm -rf); `waitForBashApproval()` blocks until user decides |
| **Bash Blacklist** | Find + Deny | `findBannedPattern()` matches against POSIX/Windows banned pattern lists — `sudo`, `rm -rf /`, fork bombs, `curl|sh`, etc. are blocked unconditionally |
| **Workspace Sandbox** | Path confinement | All `fs_read`/`fs_write`/`bash` tools must resolve inside the workspace effective CWD. Symlink escape detection, `.env` blocking, UNC path rejection, sensitive directory protection |
| **SecretStore** | AES-256-GCM | API keys can be encrypted with AES-256-GCM. Key from `SECRET_STORE_KEY` env var or auto-generated local file `~/.bitdance-agenthub/secret-store.key` |
| **Audit Trail** | Full invocation records | Every tool invocation is recorded with timestamp, risk level, input hash, approval status, and result. Artifact provenance chain tracks every version's parent |

### Veto Rules (Cannot be bypassed)

- `sudo` execution → blocked
- Filesystem write outside workspace → blocked
- Symlink escape → blocked
- `.env` file read/write → blocked
- System directories (`/etc`, `C:\Windows`, `~/.ssh`, etc.) → blocked
- Direct database access bypassing tool layer → architectural constraint

See [docs/security-and-approval.md](docs/security-and-approval.md) for the full security model.

---

## Feature Flags

Feature flags are managed in [src/config/features.ts](src/config/features.ts).

**V1 Stable** (auto-enabled): `projectWizard`, `taskGraph`, `approvalCenter`, `artifactStudio`, `recoveryCenter`, `goldenPath`, `electron`, `audit`

**P2 Ahead** (auto-disabled): `mobileApi`, `pwa`, `githubPr`, `mcpExternalTools`, `workerDistributed`, `webhook`, `cron`, `notification`

**Override via environment variable:**
```bash
AGENTHUB_FEATURES="mcpExternalTools=true,githubPr=true"
```

---

## Directory Structure

```
├── apps/
│   └── mobile/              # Capacitor mobile companion app (@agenthub/mobile)
├── docs/                    # Documentation
│   ├── quick-start.md       # 10-minute startup guide
│   ├── security-and-approval.md  # Security & approval model
│   ├── v1-feature-guide.md  # V1 feature list & P2 hidden features
│   ├── known-issues.md      # Known limitations & workarounds
│   ├── runbooks/            # Operation runbooks
│   ├── security/            # Security-related docs
│   └── validation/          # Validation & acceptance records
├── e2e/                     # Playwright E2E tests
├── electron/                # Electron main process (main.ts, paths, server bootstrap)
├── packages/
│   └── shared/              # Shared types and utilities across packages
├── public/                  # Static assets
├── scripts/                 # Build & utility scripts
├── specs/                   # Detailed numbered specifications (01–18)
├── src/
│   ├── app/                 # Next.js App Router pages & API routes
│   ├── components/          # React UI components (shadcn/ui)
│   ├── config/              # Feature flags, constants
│   ├── db/                  # Drizzle ORM schema, client, bootstrap, migrations
│   ├── lib/                 # Client-side utilities
│   ├── server/              # Application services & core logic
│   │   ├── adapters/        # Agent platform adapters (Claude Code, Codex, Custom, Mock)
│   │   ├── tools/           # Tool implementations (fs_read, fs_write, bash, etc.)
│   │   ├── security.ts      # Bash blacklist patterns
│   │   ├── tool-gateway.ts  # Centralized tool execution & audit
│   │   ├── secret-store.ts  # AES-256-GCM encryption for API keys
│   │   ├── workspace-utils.ts # Path confinement & sandbox logic
│   │   ├── pending-writes.ts # File write approval store
│   │   ├── bash-command-approval.ts # Bash risk classification
│   │   └── event-bus.ts     # HMR-safe SSE event publisher
│   ├── shared/              # Cross-layer types (StreamEvent, MessagePart, etc.)
│   ├── stores/              # Zustand state stores
│   └── types/               # TypeScript type definitions
├── .env.example             # Environment variable template
├── package.json             # Project manifest & scripts
├── pnpm-workspace.yaml      # pnpm workspace config
├── next.config.ts           # Next.js configuration
├── tsconfig.json            # TypeScript configuration
└── drizzle.config.ts        # Drizzle ORM config
```

---

## Documentation

| Document | Description |
|---|---|
| [docs/quick-start.md](docs/quick-start.md) | 10-minute startup guide with installation steps, DB init, first project creation, and common error troubleshooting |
| [docs/docker-deployment-guide.md](docs/docker-deployment-guide.md) | Docker Compose production deployment (PostgreSQL, Redis, health checks, backup/restore) |
| [docs/security-and-approval.md](docs/security-and-approval.md) | Complete security model: ToolGateway, risk levels, file write review, bash approval, workspace sandbox, SecretStore, audit trail |
| [docs/v1-feature-guide.md](docs/v1-feature-guide.md) | V1 Stable features list, P2 hidden features, and main pipeline flow |
| [docs/known-issues.md](docs/known-issues.md) | Known limitations and workarounds |
| [OVERVIEW.md](OVERVIEW.md) | Codebase map and current implementation status |
| [CLAUDE.md](CLAUDE.md) | AI collaboration rules and conventions |
| [specs/](specs/) | Detailed numbered specifications (core entities, events, tools, security) |
| [docs/v7/](docs/v7/) | V7 — Enterprise Org & RBAC architecture |
| [docs/v8/](docs/v8/) | V8 — Marketplace & Ecosystem design |
| [docs/v9/](docs/v9/) | V9 — Production Operations & Queue Workers |

---

## License

AGPL-3.0-only. See [LICENSE](./LICENSE).

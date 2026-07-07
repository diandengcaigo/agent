# AgentHub V1 — Feature Guide

This document describes all features available in AgentHub V1 RC, including stable features, hidden (P2) features, and the main execution pipeline.

---

## Table of Contents

- [V1 Stable Features](#v1-stable-features)
- [P2 Hidden Features](#p2-hidden-features)
- [Main Pipeline Flow](#main-pipeline-flow)
- [Feature Flag Management](#feature-flag-management)

---

## V1 Stable Features

The following 10 features are **stable and enabled by default** in V1 RC.

### 1. IM-Style Conversation Workspace

Agent conversations follow an IM (Instant Messaging) paradigm:

- **Single chat** — one agent per conversation
- **Group chat** — multiple agents + Orchestrator
- **Multi-conversation sidebar** — search, pin, archive, unread state
- **Message operations** — reply quoting, edit-and-resend, withdraw, regenerate, bookmark (☆ with glow animation), pin (injects into LLM long-term context)
- **Structured messages** — messages are arrays of typed parts (text, thinking, tool_use, tool_result, artifact_ref, deployment_card, dispatch_plan), not raw markdown

**Files:** `src/components/chat-panel.tsx`, `src/components/message-list.tsx`, `src/components/message-item.tsx`, `src/components/message-parts.tsx`

### 2. Multi-Agent Platform Adapters

Four agent adapters are supported:

| Adapter | SDK | Key Features |
|---|---|---|
| **Claude Code** | `@anthropic-ai/claude-agent-sdk` | Full Claude Code tool set, session continuation, OAuth |
| **Codex** | `@openai/codex-sdk` | Isolated `CODEX_HOME`, AgentHub MCP bridge, write approval hook |
| **Custom Agent** | OpenAI Chat Completions API | Compatible with OpenAI, DeepSeek, Volcano Ark, OpenRouter, SiliconFlow, etc. |
| **Mock** | — | Fake event stream for development (no token cost) |

**Key points:**
- Custom agents can be created in the UI with their own model, provider, system prompt, base URL, API key, and tool set
- Claude Code works with existing local login (no separate API key needed)
- Codex runs in isolated directories to prevent conflicts with local Codex/CC Switch

**Files:** `src/server/adapters/`

### 3. Orchestrator & Task Dispatch

The Orchestrator is a special agent that can split work across multiple agents:

- **Three-phase workflow:** Plan → Review → Execute
- **DAG scheduling** — tasks run in parallel where dependencies allow
- **Dispatch plan visualization** — tree/graph view of planned tasks
- **Cascading abort** — aborting a parent run aborts all children
- **Conflict detection** — same-wave write tracking + detection + reporting
- **Structured handoffs** — `user_input`, `unrecoverable`, `missing_capability → replan`, `missing_tool → redispatch`

**Files:** `src/server/agent-runner.ts`, `src/server/tools/plan-tasks.ts`, `src/components/dispatch-plan-card.tsx`

### 4. Artifact System

Agents create structured artifacts with versioning:

| Type | Preview | Features |
|---|---|---|
| **`web_app`** | Sandboxed iframe | Deploy static output (`dist`, `build`, `out`, `client/dist`), local preview URL, source/container download |
| **`document`** | Markdown rendering | Full markdown with syntax highlighting |
| **`image`** | Image viewer | Inline image display |
| **`ppt`** | Slide viewer | Structured slides JSON, full theme token, real `.pptx` export |
| **`code_file`** | CodeMirror editor | Workspace file reference, inline edit → new version |
| **`diff`** | Version comparison | Side-by-side diff between artifact versions |

**Artifact lifecycle:**
- Each artifact has a version chain (`parentArtifactId`)
- Versions can be compared (diff view)
- Inline editing creates new versions
- Export/download for `web_app` and `ppt`

**Files:** `src/server/artifact-service.ts`, `src/server/deployment-service.ts`, `src/server/ppt-export.ts`, `src/components/artifact-preview-panel.tsx`

### 5. File System Tools

Conversation workspace tools:

- **`fs_read`** — Read files inside the workspace
- **`fs_write`** — Write files inside the workspace (with approval modes)
- **`bash`** — Execute shell commands inside the workspace
- **Workspace modes:** Sandbox (isolated, with quotas) or Local (bind real directory)

**Safety features:**
- All paths validated against workspace boundaries
- `fs_write` supports review mode (diff + approval)
- `bash` supports banned-pattern detection + risk classification + approval

**Files:** `src/server/tools/fs-read.ts`, `src/server/tools/fs-write.ts`, `src/server/tools/bash.ts`

### 6. Security & Approval System

Comprehensive multi-layer security:

- **ToolGateway** — centralized execution with audit records
- **File write approval** — pending-writes store with diff preview
- **Bash approval** — risk classification + pending-bash-commands
- **Bash blacklist** — platform-specific banned command patterns
- **Workspace sandbox** — path confinement, symlink detection, `.env` blocking
- **SecretStore** — optional AES-256-GCM encryption
- **Full audit trail** — every tool invocation recorded

See [security-and-approval.md](security-and-approval.md) for complete details.

### 7. Token Usage Tracking

Per-run and per-message token accounting:

- Token counts with cache hit rate
- Global usage analytics tab in sidebar
- Supports Claude Code, Codex, and Custom agent token reporting

**Files:** `src/components/usage-dashboard.tsx`, `src/components/usage-badge.tsx`, `src/app/api/usage/`

### 8. Electron Desktop App

Full desktop packaging support:

- **macOS:** DMG (arm64)
- **Windows:** NSIS installer (x64)
- **Development:** `pnpm electron:dev` launches Electron window connected to Next.js dev server
- **Packaged data:** macOS `~/Library/Application Support/AgentHub/data`, Windows `%APPDATA%/AgentHub/data`
- **SQLite ABI switching** — automatic between Node.js and Electron ABI for `better-sqlite3`

**Files:** `electron/`, `scripts/`

### 9. Audit Page

Standalone audit page at `/audit`:

- View tool invocation history
- Filter by conversation, agent, task ID, event type
- Grouped by conversation / task / agent
- Task event timeline

**Files:** `src/app/audit/`

### 10. Golden Path Verification

Automated pipeline validation:

- `golden-path-v1.spec.ts` — E2E test covering the core user flow
- `native-real-provider-smoke.spec.ts` — Real provider (DeepSeek) integration smoke test
- `pnpm golden-path:verify` — Script-based verification

**Files:** `e2e/golden-path-v1.spec.ts`, `e2e/native-real-provider-smoke.spec.ts`, `scripts/verify-golden-path.mjs`

---

## P2 Hidden Features

The following 8 features are **fully implemented in code but hidden by default** in V1 RC. They will be enabled in subsequent releases.

| # | Feature | Feature Flag | Status | Description |
|---|---|---|---|---|
| 1 | **Mobile API** | `mobileApi` | ✅ Implemented | REST API for mobile companion: conversation list, messages, send, approve/reject. Bearer token auth, LAN + Tailscale modes |
| 2 | **PWA** | `pwa` | ✅ Implemented | Progressive Web App support: service worker (`public/sw.js`), manifest (`public/manifest.json`) |
| 3 | **GitHub PR** | `githubPr` | ✅ Implemented | GitHub PR creation and management from within AgentHub |
| 4 | **MCP External Tools** | `mcpExternalTools` | ✅ Implemented | External MCP server management: DB schema, Claude/Codex wiring, server management API, settings UI, custom adapter MCP client with `trust='ask'` approval gate |
| 5 | **Worker Distributed Execution** | `workerDistributed` | ✅ Implemented | Distributed agent execution across worker processes |
| 6 | **Webhook Subscriptions** | `webhook` | ✅ Implemented | External webhook triggers with HMAC signature verification |
| 7 | **Cron Schedules** | `cron` | ✅ Implemented | Scheduled task execution with configurable intervals |
| 8 | **Notification Channels** | `notification` | ✅ Implemented | Multi-channel notifications: webhook, Feishu, DingTalk, WeChat Work, email |

### Enabling P2 Features

To test a P2 feature, set the `AGENTHUB_FEATURES` environment variable:

```bash
# Enable MCP tools and GitHub PR
AGENTHUB_FEATURES="mcpExternalTools=true,githubPr=true" corepack pnpm dev
```

On Windows (PowerShell):

```powershell
$env:AGENTHUB_FEATURES="mcpExternalTools=true,githubPr=true"
corepack pnpm dev
```

---

## Main Pipeline Flow

The primary execution pipeline:

```
┌─────────────────────────────────────────────────────────────────────┐
│                        AgentHub Pipeline                            │
└─────────────────────────────────────────────────────────────────────┘

  1. User creates/opens a conversation
     │
  2. User sends a message (or selects agents, sets workspace mode)
     │
  3. AgentRunner starts a Run for the target agent(s)
     │
  4. Adapter translates the request to the agent platform
     │
  5. Agent produces StreamEvents (text, thinking, tool_use, tool_result)
     │
     ├──▶ Tool Invocation (via ToolGateway)
     │       │
     │       ├─▶ Low risk → execute immediately
     │       ├─▶ Medium risk → check approval mode → execute or pend
     │       └─▶ High risk → classify → show approval dialog → execute or reject
     │       │
     │       ▼
     │    Artifact created / File written / Command executed
     │
  6. Agent completes → StreamEvent pushed via SSE
     │
  7. UI store applies event → message rendered
     │
  8. (If Orchestrator) Evaluate if dispatch needed → Phase 2
     │
  9. Artifacts available for preview, editing, export
```

### Native Multi-Agent v1 Flow (Orchestrator)

```
  Orchestrator receives user request
       │
  1. Plan phase: Orchestrator creates task plan (DAG)
       │
  2. Review phase: User reviews and approves the plan
       │
  3. Dispatch phase:
       ├── Task A → Agent 1 (runs independently)
       ├── Task B → Agent 2 (may depend on Task A output)
       └── Task C → Agent 3 (parallel to B)
       │
  4. Agents report: progress, blockers, handoff requests
       │
  5. High-risk handoffs: editable approval cards
  6. Approved handoffs: become downstream tasks
       │
  7. Aggregation: Orchestrator summarizes results
       │
  8. Final response: presented in conversation
```

---

## Feature Flag Management

Feature flags are defined in `src/config/features.ts`.

### Flag Types

```typescript
type FeatureFlag =
  | 'projectWizard'       // V1 Stable
  | 'taskGraph'           // V1 Stable
  | 'approvalCenter'      // V1 Stable
  | 'artifactStudio'      // V1 Stable
  | 'recoveryCenter'      // V1 Stable
  | 'goldenPath'          // V1 Stable
  | 'electron'            // V1 Stable
  | 'audit'               // V1 Stable
  | 'mobileApi'           // P2 Hidden
  | 'pwa'                 // P2 Hidden
  | 'githubPr'            // P2 Hidden
  | 'mcpExternalTools'    // P2 Hidden
  | 'workerDistributed'   // P2 Hidden
  | 'webhook'             // P2 Hidden
  | 'cron'                // P2 Hidden
  | 'notification'        // P2 Hidden
```

### Checking Flags in Code

```typescript
import { isEnabled, getFeatureFlags } from '@/config/features'

// Check a single flag
if (isEnabled('mcpExternalTools')) {
  // Show MCP server management UI
}

// Get all flags
const flags = getFeatureFlags()
```

### Environment Variable Override

```bash
# Linux/macOS
export AGENTHUB_FEATURES="mcpExternalTools=true,githubPr=true,cron=true"

# Windows (CMD)
set AGENTHUB_FEATURES=mcpExternalTools=true,githubPr=true,cron=true

# Windows (PowerShell)
$env:AGENTHUB_FEATURES="mcpExternalTools=true,githubPr=true,cron=true"
```

# AgentHub V1 — Security & Approval Model

AgentHub assumes **LLM output is untrusted**. Every action that touches the filesystem, executes a command, or reads outside-memory data is gated through a layered security system.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [ToolGateway Architecture](#toolgateway-architecture)
- [Risk Levels](#risk-levels)
- [File Write Approval (fs_write)](#file-write-approval-fs_write)
- [Bash Approval](#bash-approval)
- [Workspace Sandbox](#workspace-sandbox)
- [SecretStore — AES-256-GCM Encryption](#secretstore--aes-256-gcm-encryption)
- [Audit Trail & Provenance](#audit-trail--provenance)
- [Veto Rules](#veto-rules)
- [Implementation Files](#implementation-files)

---

## Architecture Overview

```
LLM Output (untrusted)
    │
    ▼
Adapters (Claude Code / Codex / Custom / Mock)
    │
    ▼
AgentRunner → ToolExecutor
    │
    ▼
ToolGateway ←───────────────┐
    │                       │
    ├─ Risk Classification   │
    ├─ Audit Recording       │
    └─ Route to Tool Handler │
         │                   │
         ▼                   │
    ┌────┴────┬──────┬───────┤
    │         │      │       │
 fs_write   bash   fs_read  (other tools)
    │         │      │
    ▼         ▼      ▼
Workspace Sandbox (path confinement, symlink detection, quotas)
    │
    ▼
Filesystem / Shell
```

---

## ToolGateway Architecture

The **ToolGateway** (`src/server/tool-gateway.ts`) is the **single entry point** for all tool invocations with side effects. No tool bypasses this layer.

### Flow

1. **Receive** — Tool name + arguments from AgentRunner
2. **Route** — `routeToolInvocation(toolName)` determines the tool handler and its risk policy
3. **Record Start** — `recordToolInvocationStart()` persists invocation metadata (project, conversation, run, agent, risk level, input hash)
4. **Execute** — `tool.handler(args, ctx)` runs the actual tool logic
5. **Record Finish** — `recordToolInvocationFinish()` persists outcome (status, output/error, duration, receipt)
6. **Return Result** — `ToolResult` back to the adapter/runner

### Key Properties

- **All side effects are audited** — every invocation gets a unique ID and is stored in the database
- **Risk level is assigned at routing time** — even before execution begins
- **Unknown tools are rejected** with a clear error message
- **Abort signals are propagated** — if the run is aborted mid-execution, the tool gets the signal

---

## Risk Levels

Each tool invocation is classified at routing time into one of three risk levels:

| Level | Description | Behavior | Examples |
|---|---|---|---|
| **Low** | No side effects, read-only | Auto-execute without approval | `fs_read`, `read_artifact`, `read_attachment` |
| **Medium** | Has side effects, low risk | May require approval depending on workspace mode | `fs_write` in review mode, `bash` with safe commands |
| **High** | Destructive or dangerous | Requires explicit user approval + risk explanation | `bash` with package installs, git reset, rm -rf; `fs_write` to critical paths |

Risk classification is defined in the tool router and per-tool logic:

- **`fs_write`**: `tool-router` assigns risk based on the `fsWriteApprovalMode` of the conversation
- **`bash`**: `classifyBashApproval()` in `src/server/bash-command-approval.ts` checks for risky patterns

---

## File Write Approval (fs_write)

### Modes

Each conversation has an `fsWriteApprovalMode` that controls how file writes are handled:

| Mode | Behavior |
|---|---|
| **`auto`** | Writes happen immediately without user intervention |
| **`review`** (default) | Writes are registered in the `PendingWritesStore`, a diff is generated, and the user must approve or reject before the write is applied |

### Review Mode Flow

1. Agent calls `fs_write(path, content)`
2. `fsWriteTool.handler()` checks `fsWriteApprovalMode`
3. If `review`: `pendingWrites.register()` creates a `PendingWrite` record with:
   - Path, absolute path
   - Old content (read from existing file if present)
   - New content
4. An `fs_write.pending` event is published via SSE to the UI
5. UI shows the pending write with a diff (old vs new content)
6. User approves or rejects:
   - **Approve**: `pendingWrites.approve(id)` writes the file via `writeFileInWorkspace()`
   - **Reject**: `pendingWrites.reject(id)` discards the write
   - **Run abort**: `pendingWrites.cancel(id)` resolves with `{ applied: false }`
7. An `fs_write.resolved` event is published via SSE

### Key Points

- Diffs are rendered with `react-diff-viewer-continued`
- Old content is captured at registration time; if the file doesn't exist, `oldContent` is `null` (new file creation)
- In sandbox mode, workspace-level quotas are checked on write (100 MB / 1000 files)
- File content is capped at 100 KB per write

---

## Bash Approval

Bash commands go through a two-stage security check:

### Stage 1: Blacklist (Hard Block)

`findBannedPattern(command)` in `src/server/security.ts` matches the command against platform-specific banned patterns.

**POSIX banned patterns (selection):**

| Pattern | Reason |
|---|---|
| `rm -rf /` | Destructive |
| `sudo` | Privilege escalation |
| `chmod 777 /` | System permission change |
| Fork bomb `:(){ :\|:& };:` | Denial of service |
| `curl|bash` / `wget|sh` | Remote code execution |
| `eval` / `exec` | Arbitrary code execution |

**Windows banned patterns (selection):**

| Pattern | Reason |
|---|---|
| `del /F /Q C:\` | Destructive |
| `rd /S /Q C:\` | Destructive |
| `Remove-Item -Recurse -Force` | Destructive |
| `format C:` | Disk destruction |
| `shutdown` / `restart-computer` | System shutdown |
| `reg delete` | Registry modification |
| `iex(iwr ...)` | Remote code execution |
| `bcdedit` / `diskpart` | Boot/system modification |

If a banned pattern is matched, the command is **rejected immediately** with an error message identifying the matched pattern.

### Stage 2: Risk Classification (Soft Block)

`classifyBashApproval(command, platform)` checks for risky but legitimate patterns:

| Pattern | Reason | Auto-approve? |
|---|---|---|
| `npm install` / `pnpm add` | Package dependency changes | Require approval |
| `npx` / `bunx` | Package runner execution | Require approval |
| `pip install` | Python dependency changes | Require approval |
| `git reset` / `git clean` | Discarding local changes | Require approval |
| `rm -rf <dir>` (non-system) | Recursive deletion | Require approval |
| `chmod` / `chown` | Permission changes | Require approval |
| `docker run` / `docker compose` | Container operations | Require approval |
| `ls`, `git status`, `pnpm build` | Read-only / build | Auto-approve |

### Wait for Approval

If approval is required, `waitForBashApproval()`:
1. Registers a pending bash command in `PendingBashCommandsStore`
2. Publishes a `bash.pending` SSE event
3. Waits for the user to approve or reject
4. If the run is aborted, the pending command is cancelled

---

## Workspace Sandbox

Every conversation has a workspace that confines all file and bash operations.

### Workspace Modes

| Mode | Description | Storage Location | Quota |
|---|---|---|---|
| **Sandbox** | Isolated workspace for agent experimentation | `.agenthub-data/workspaces/<conversationId>/` | 100 MB / 1000 files |
| **Local** | Bind to a real local project directory | User-specified directory | No quota (managed by git) |

### Path Confinement

All `fs_read`, `fs_write`, and `bash` tools enforce:

1. **Path resolution** — Relative paths are resolved against the effective CWD (sandbox root or local bound path)
2. **Path containment check** — `isPathWithin(child, parent)` ensures the resolved path is inside the workspace
3. **Symlink escape detection** — `assertNoSymlinkEscape()` resolves symlinks via `realpathSync()` and checks the resolved path is still within workspace
4. **Case-insensitive matching** on Windows

### Path Safety (Session Creation)

When creating a conversation in local mode, `isPathSafe()` rejects:

- `.env` files (`.env`, `.env.local`, `.env.production`, etc.)
- System directories: `/etc`, `/usr`, `/bin`, `/sbin`, `/var`, `C:\Windows`, `C:\Program Files`
- User home directory itself (must bind to a subdirectory)
- Sensitive user paths: `~/.ssh`, `~/.aws`, `~/.gcloud`, `~/.kube`, `~/.gnupg`, `~/.docker`, `~/.azure`, `AppData\Roaming\Microsoft\Credentials`
- UNC device paths (`\\?\`, `\\.\`)
- UNC network paths (`\\server\share`)

### Sandbox Quotas (Sandbox Mode Only)

| Limit | Value |
|---|---|
| Per-file size | 100 KB |
| Per-workspace total size | 100 MB |
| Per-workspace file count | 1,000 files |
| Per-command output | 10,000 chars |
| Command timeout | 15 minutes (max) |

---

## SecretStore — AES-256-GCM Encryption

The SecretStore (`src/server/secret-store.ts`) provides encryption for sensitive data (API keys).

### Algorithm

- **Algorithm:** AES-256-GCM (authenticated encryption)
- **Key length:** 32 bytes (256 bits)
- **IV length:** 16 bytes (128 bits)
- **Auth tag length:** 16 bytes (128 bits)

### Key Hierarchy

1. **Environment variable** `SECRET_STORE_KEY` — 32-byte hex string (highest priority)
2. **Key file** — `~/.bitdance-agenthub/secret-store.key` (auto-generated if missing)
3. **Auto-generation** — If neither exists, a random 256-bit key is generated and persisted to the key file

### Encryption Format

```
base64(iv):base64(authTag):base64(ciphertext)
```

### Usage

```typescript
import { encrypt, decrypt } from '@/server/secret-store'

// Encrypt
const encrypted = encrypt('sk-...my-api-key...')

// Decrypt
const plaintext = decrypt(encrypted) // throws on bad key or tampered data

// Mask for display
import { maskApiKey } from '@/server/secret-store'
maskApiKey('sk-abcdefghijklmnop') // → 'sk-ab****mnop'
```

### Key Points

- The SecretStore is **not used for API keys by default** — the project uses filesystem permissions for the single-user local scenario
- It is available as an **opt-in encryption layer** for environments that require at-rest encryption
- The `maskApiKey()` utility is always used for displaying keys in the UI (shows first 4 + last 4 characters)

---

## Audit Trail & Provenance

### Tool Invocation Audit

Every tool invocation is recorded in the database via `recordToolInvocationStart()` and `recordToolInvocationFinish()`. The audit record includes:

| Field | Description |
|---|---|
| `id` | Unique invocation ID |
| `projectId` | Project context |
| `conversationId` | Conversation context |
| `runId` | Agent run context |
| `agentId` | Agent that invoked the tool |
| `toolName` | Name of the tool |
| `riskLevel` | `low` / `medium` / `high` |
| `input` | Serialized tool arguments |
| `inputHash` | SHA-256 hash of inputs |
| `approvalId` | Approval record (if applicable) |
| `startedAt` | Timestamp |
| `finishedAt` | Timestamp |
| `durationMs` | Execution duration |
| `status` | `complete` / `failed` / `aborted` |
| `output` | Tool result (for successful executions) |
| `errorJson` | Error details (for failures) |

### Artifact Provenance

Artifacts maintain a version chain:

- Each artifact has a `parentArtifactId` linking to its predecessor
- Versions are numbered sequentially per artifact
- The diff between versions can be viewed in the UI
- Artifacts track their creator (`agentId`, `runId`) and creation timestamp

---

## Veto Rules

The following actions **cannot be bypassed** under any circumstance:

| Rule | Implementation | Consequence |
|---|---|---|
| **`sudo` execution** | POSIX banned pattern | Command rejected |
| **Write outside workspace** | `assertPathWithinWorkspace()` | `WorkspacePathError` thrown |
| **Symlink escape** | `assertNoSymlinkEscape()` | `WorkspacePathError` thrown |
| **`.env` file read/write** | `isDotEnvFile()` check | Path rejected |
| **System directory access** | `getSystemRoots()` check | Path rejected |
| **Sensitive user paths** | `getSensitiveSegments()` check | Path rejected |
| **Direct DB bypass** | Architecture constraint | Only possible by editing the SQLite file directly |
| **Unknown tool** | `routeToolInvocation()` | Error returned to agent |

---

## Implementation Files

| File | Purpose |
|---|---|
| `src/server/tool-gateway.ts` | Centralized tool execution, audit, and risk routing |
| `src/server/tool-gateway.test.ts` | ToolGateway unit tests |
| `src/server/security.ts` | Bash blacklist patterns (POSIX + Windows) |
| `src/server/bash-command-approval.ts` | Bash risk classification and approval wait |
| `src/server/bash-command-approval.test.ts` | Bash approval tests |
| `src/server/pending-writes.ts` | Pending file write store (approve/reject/cancel) |
| `src/server/pending-bash-commands.ts` | Pending bash command store |
| `src/server/workspace-utils.ts` | Path confinement, symlink detection, path safety |
| `src/server/workspace-utils.test.ts` | Workspace utility tests |
| `src/server/secret-store.ts` | AES-256-GCM encryption/decryption |
| `src/server/secret-store.test.ts` | SecretStore tests |
| `src/server/tools/fs-write.ts` | File write tool (review/auto modes) |
| `src/server/tools/bash.ts` | Bash execution tool (blacklist + approval) |
| `src/server/tools/fs-read.ts` | File read tool (sandbox confined) |
| `src/server/dispatch-file-writes.ts` | Write tracking for conflict detection |
| `src/server/dispatch-run-evidence.ts` | Run evidence recording |
| `src/server/tool-invocation-service.ts` | Persistence layer for tool audit records |
| `specs/07-tools.md` | Tool specification (approval modes) |
| `specs/11-platform.md` | Platform security spec (blacklist, sandbox) |

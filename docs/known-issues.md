# AgentHub V1 — Known Issues & Limitations

This document tracks known issues, limitations, and workarounds for AgentHub V1 RC.

---

## Table of Contents

- [Mobile Support Not Complete](#mobile-support-not-complete)
- [P2 Features Hidden by Default](#p2-features-hidden-by-default)
- [No Multi-User Collaboration](#no-multi-user-collaboration)
- [No Cloud Deployment](#no-cloud-deployment)
- [Electron Packaging: better-sqlite3 Native Module Issues](#electron-packaging-better-sqlite3-native-module-issues)
- [Linux Desktop Packaging Not Configured](#linux-desktop-packaging-not-configured)
- [Claude Code SDK Sandbox Quota Blind Spots](#claude-code-sdk-sandbox-quota-blind-spots)
- [SDK-Level Approval Bridges Vary by Adapter](#sdk-level-approval-bridges-vary-by-adapter)
- [Mobile Companion App Is Not a Standalone Runtime](#mobile-companion-app-is-not-a-standalone-runtime)
- [FDS/PyroSim Requires Local Case Files](#fdspyrosim-requires-local-case-files)

---

## Mobile Support Not Complete

**Issue:** The mobile companion app is under development. While the REST API backend is fully implemented (9 mobile endpoints, Bearer token auth, LAN + Tailscale pairing modes), and the Capacitor shell is scaffolded, the following are not yet complete:

- **Native build testing** — Capacitor builds for iOS and Android have not been tested on real devices
- **UI polish** — The mobile web UI is functional but not fully polished for production use
- **Offline support** — The mobile app requires an active connection to the desktop AgentHub host

**Status:** ✅ Backend complete, Capacitor shell scaffolded, web-based mock verification passed. Native device testing is planned.

**Workaround:** The mobile web interface can be accessed from a mobile browser on the same LAN as the desktop AgentHub host.

---

## P2 Features Hidden by Default

**Issue:** Eight features are fully implemented but hidden behind P2 feature flags in V1 RC. These are considered "ahead-of-schedule" features that will be exposed in subsequent versions.

| Feature | Flag | Reason |
|---|---|---|
| **MCP External Tools** | `mcpExternalTools` | External MCP servers run outside the workspace sandbox; requires additional security hardening |
| **GitHub PR** | `githubPr` | GitHub OAuth flow needs more testing |
| **Worker Distributed Execution** | `workerDistributed` | Needs robustness testing for edge cases |
| **Webhook Subscriptions** | `webhook` | V1 scope freeze; available in 2.0 |
| **Cron Schedules** | `cron` | V1 scope freeze; available in 2.0 |
| **Notification Channels** | `notification` | V1 scope freeze; available in 2.0 |
| **PWA** | `pwa` | V1 scope freeze |
| **Mobile API** | `mobileApi` | Companion app not yet released |

**Status:** ✅ Implemented but disabled by default.

**Workaround:** Set `AGENTHUB_FEATURES` environment variable to enable specific features:

```bash
AGENTHUB_FEATURES="mcpExternalTools=true,githubPr=true" corepack pnpm dev
```

---

## No Multi-User Collaboration

**Issue:** AgentHub is a **single-user** application in V1. There is no support for:

- Multiple users collaborating in the same conversation
- Role-based access control
- Shared workspaces across users
- Multi-tenant data isolation

**Status:** ✅ Design decision for V1. The app is local-first and single-user by design.

**Workaround:** Users on the same machine can share the application by running separate instances with different data directories, but this is not a supported workflow.

---

## No Cloud Deployment

**Issue:** AgentHub is designed as a **local-first** application. While it runs as a standard Next.js app and could theoretically be deployed to a server, the following are **not supported** in V1:

- Cloud hosting deployment guide
- Docker Compose for production
- HTTPS/SSL configuration
- Reverse proxy setup
- Persistent multi-session server mode

**Status:** ✅ Design decision for V1. The local Docker setup (`docker-compose.yml`, `Dockerfile`) exists for development convenience only.

---

## Electron Packaging: better-sqlite3 Native Module Issues

**Issue:** The `better-sqlite3` package is a native Node.js addon that must be compiled for the specific Node.js or Electron ABI (Application Binary Interface). This causes issues in several scenarios.

### Symptoms

- **After `pnpm install` or Node.js version change:** `Error: The module '...better-sqlite3.node' was compiled against a different Node.js ABI version`
- **After Electron version change:** Similar ABI mismatch error when running packaged app
- **After `pnpm build` followed by `pnpm dev`:** The Electron-ABI build doesn't work with the Node.js dev server

### Root Cause

The project uses two different ABI builds depending on the command:

| Command | ABI Target |
|---|---|
| `pnpm dev`, `pnpm test`, `pnpm e2e` | Node.js ABI |
| `pnpm build`, `pnpm start`, `pnpm db:*` | Electron ABI |
| Packaged Electron app | Electron ABI |

### Workaround

```bash
# Rebuild for Node.js ABI (after ABI mismatch in dev)
corepack pnpm sqlite:ensure:node

# Rebuild for Electron ABI (after ABI mismatch in build/start)
corepack pnpm sqlite:ensure:electron

# Full Electron native module rebuild
corepack pnpm electron:rebuild

# Clean rebuild
corepack pnpm rebuild better-sqlite3
```

### Cross-Platform Building

- **macOS → Windows cross-builds** are not reliable for native modules
- **Different CPU architectures** (arm64 → x64) require separate build runs on the target platform
- **Recommended approach:** Build on the target OS and architecture, or use a CI matrix

---

## Linux Desktop Packaging Not Configured

**Issue:** The `package.json` build configuration only targets macOS (DMG, arm64) and Windows (NSIS, x64). Linux desktop packaging is not configured.

**Status:** Not planned for V1.

**Workaround:** Linux users can run AgentHub as a web app via `pnpm dev` or `pnpm build && pnpm start`. An Electron Linux build can be added by extending the `package.json#build` configuration.

---

## Claude Code SDK Sandbox Quota Blind Spots

**Issue:** Claude Code SDK has its own tool layer that can write files without going through AgentHub's `fs_write` tool. Specifically:

- Claude Code's built-in **Edit** and **Write** tools write files directly through the SDK
- Sandbox quota enforcement (100 MB / 1000 file limit) only applies to AgentHub-managed file tools
- Claude Code's **Task** tool can spawn sub-agents, which may also write files outside AgentHub's quota tracking

**Status:** Known limitation. The sandbox quota is enforced for tools routed through AgentHub's ToolGateway. Claude Code's internal tool invocations are bridged through `canUseTool` hooks, but deep nesting (sub-agents) still has blind spots.

**Workaround:** For quota-sensitive projects, prefer using AgentHub's `fs_write` tool directly, or use Local mode (no quota) where you manage files with git.

---

## SDK-Level Approval Bridges Vary by Adapter

**Issue:** Each adapter exposes a different level of integration with AgentHub's approval system:

| Adapter | Write Approval | Command Approval | Risk Classification |
|---|---|---|---|
| **Claude Code** | ✅ Via `canUseTool` hook (Edit/Write → pending-writes) | ✅ Via `canUseTool` hook | ✅ Classify + block |
| **Codex** | ✅ Review mode intercepts `file_change` → pending-writes diff | ✅ Via hook | ✅ Full integration |
| **Custom Agent** | ✅ Via `fs_write` tool | ✅ Via `bash` tool | ✅ Full integration |
| **Mock** | N/A | N/A | N/A |

**Status:** Works as designed. Each adapter bridges to the approval system to the maximum extent the SDK allows.

---

## Mobile Companion App Is Not a Standalone Runtime

**Issue:** The mobile companion app (`apps/mobile`) is designed as a **companion client** — it connects to a desktop AgentHub host over LAN or Tailscale. It is **not** a standalone agent runtime:

- Agent execution always happens on the desktop
- Mobile app observes runs, sends messages, and handles approvals
- No local SQLite database on mobile
- Network connection to desktop is required

**Status:** ✅ Design decision. Intentional: mobile is a remote control / monitoring interface, not a full runtime. The Capacitor companion workflow pairs the phone to the desktop AgentHub host.

---

## FDS/PyroSim Requires Local Case Files

**Issue:** The FDS (Fire Dynamics Simulator) and PyroSim integration tools (`fds_sim` tool, `ag_fds_engineer` agent) require:

- Local case files under `FDS_CASE_DIR` or `EV_FIRE_PROJECT_DIR` environment variables
- `fds` binary on `PATH` or configured via `FDS_BINARY`
- `validate` and `run` sub-commands need the actual simulator installed

**Status:** ✅ Working for users with the required local setup.

**Workaround:** If you don't have FDS installed, the `fds_sim` tool will return an error indicating the missing dependency. The `ag_fds_analyst` agent can still help with analysis tasks without running simulations.

# AgentHub V1 RC — 10-Minute Quick Start Guide

Get AgentHub running locally in 10 minutes.

---

## Requirements

| Resource | Minimum | Recommended |
|---|---|---|
| OS | Windows 10+, macOS 12+ | Windows 11 / macOS 14+ |
| Node.js | 20.x | 22.x+ |
| pnpm | 9.x (corepack) | 9.x (corepack) |
| Disk | 500 MB | 1 GB |
| RAM | 4 GB | 8 GB |

### Checking Your Environment

```bash
node --version   # Should be v20.x or v22.x
npm --version    # Should come with Node.js
corepack --version  # Should be available since Node 16.9+
```

### Enable corepack

```bash
corepack enable
corepack enable pnpm
```

If corepack is not available, install pnpm directly:

```bash
npm install -g pnpm@latest
```

---

## Installation Steps

### Step 1: Clone the Repository

```bash
git clone <repo-url> agenthub
cd agenthub
```

### Step 2: Install Dependencies

```bash
corepack pnpm install
```

This installs all workspace dependencies (Next.js 16, React 19, better-sqlite3, Drizzle ORM, Electron 33, etc.). The first install may take 1–3 minutes.

**Note on Windows:** If you encounter native module build errors for `better-sqlite3`, make sure you have the [Visual Studio Build Tools](https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022) installed with the "Desktop development with C++" workload.

### Step 3: (Optional) Configure API Keys

```bash
cp .env.example .env.local
```

Edit `.env.local` to add your API keys:

```bash
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
DEEPSEEK_API_KEY=sk-...
ARK_API_KEY=...      # Volcano Ark
```

You can also configure keys later in the app via the Settings panel (gear icon in sidebar).

### Step 4: Start Development Server

```bash
corepack pnpm dev
```

Expected output:

```
▲ Next.js 16.x.x
- Local:        http://localhost:3000
- Environments: .env.local

✓ Database auto-initialized
✓ Built-in agents seeded
```

### Step 5: Open the App

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Database Initialization

The SQLite database is **auto-created** on first startup:

- **Location:** `.agenthub-data/agenthub.db`
- **Workspace files:** `.agenthub-data/workspaces/`
- **Schema:** Applied automatically via Drizzle ORM on first launch
- **Built-in agents:** 7 agents are seeded automatically (Orchestrator, PM, UI Designer, Frontend Engineer, Reviewer, ETF Analyst, FDS Engineer)

### Manual Database Operations

If you need to re-apply the schema or reseed:

```bash
# Push schema (reapply Drizzle migrations)
corepack pnpm db:push

# Re-seed built-in agents
corepack pnpm db:seed

# Open Drizzle Studio (browser-based DB viewer)
corepack pnpm db:studio
```

---

## Create Your First Project

1. **Open the app** at [http://localhost:3000](http://localhost:3000)
2. **Click "New Conversation"** in the sidebar
3. **Select a workspace mode:**
   - **Sandbox** (default) — files go to `.agenthub-data/workspaces/<conversationId>/`
   - **Local** — bind to a real project directory on your machine
4. **Choose agents** to include in the conversation (Orchestrator + any other agents)
5. **Type your first message**, for example:
   > "Create a simple TODO app with HTML, CSS, and JavaScript"
6. **Watch the agent work** — you'll see streaming responses, tool calls, file writes, and artifact creation in real time
7. **Review pending writes** — in review mode, file changes show a diff; approve or reject each change
8. **View results** — artifacts render inline: web apps in sandboxed iframes, documents as markdown, PPTs as slides

---

## Setting Up for Desktop Development

```bash
# Start Electron in development mode
corepack pnpm electron:dev
```

This launches both the Next.js dev server and an Electron window. Hot module replacement works — changes to React components reflect immediately.

For packaging:

```bash
# macOS DMG
corepack pnpm build && corepack pnpm electron:prebuild && corepack pnpm electron:tsc && corepack pnpm exec electron-builder --mac dmg --arm64

# Windows NSIS installer
corepack pnpm build && corepack pnpm electron:prebuild && corepack pnpm electron:tsc && corepack pnpm exec electron-builder --win nsis --x64
```

Output goes to `release/`.

---

## Common Startup Errors & Fixes

### Port 3000 Already in Use

```bash
# Find the process using port 3000
netstat -ano | grep :3000   # Windows
lsof -i :3000               # macOS

# Kill it, or use a different port
# Edit next.config.ts or set PORT env variable:
export PORT=3001
corepack pnpm dev
```

### better-sqlite3 Native Module Version Mismatch

```bash
# Rebuild for Node.js ABI (used by dev/test/e2e):
corepack pnpm sqlite:ensure:node

# Rebuild for Electron ABI (used by build/start/db:*):
corepack pnpm sqlite:ensure:electron

# Full Electron native module rebuild:
corepack pnpm electron:rebuild
```

**Error message example:**
```
Error: The module '...better-sqlite3.node' was compiled against a different Node.js ABI version
```

### HMR (Hot Module Replacement) Not Working

- Ensure you're not running multiple `pnpm dev` instances
- Try a clean restart: `Ctrl+C` to stop, then `corepack pnpm dev` again
- Clear Next.js cache: `rm -rf .next/`

### Missing Dependencies After Pull

```bash
corepack pnpm install
```

### EACCES: permission denied (macOS/Linux)

```bash
# If node_modules has permission issues:
sudo chown -R $(whoami) node_modules
corepack pnpm install --force
```

---

## Docker Deployment (10-Minute Local Setup)

Run AgentHub in Docker for a production-like local environment. This uses SQLite for local data (no external PostgreSQL/Redis needed), perfect for evaluation and development testing.

### Prerequisites

- **Docker** 24.0+ and **Docker Compose** v2.20+
- 4 GB RAM minimum, 8 GB recommended

### Step 1: Clone and Configure

```bash
git clone <repo-url> agenthub
cd agenthub

# Copy environment template and configure API keys
cp .env.example .env.local
# Edit .env.local — add at least one AI provider key:
#   ANTHROPIC_API_KEY=sk-ant-...
#   or OPENAI_API_KEY=sk-...
#   or DEEPSEEK_API_KEY=sk-...
```

### Step 2: Start the Container

```bash
docker compose up -d
```

Docker builds the image (multi-stage, ~2–3 minutes on first run) and starts the container:

```
[+] Building 65.7s (20/20) FINISHED
[+] Running 2/2
 ✔ Container agenthub-agenthub-1  Started
```

### Step 3: Verify It's Running

```bash
# Check container status
docker compose ps

# Expected:
# NAME                   IMAGE              STATUS          PORTS
# agenthub-agenthub-1    agenthub-agenthub  Up (healthy)    0.0.0.0:3000->3000/tcp

# Health check endpoint
curl -sf http://localhost:3000/api/console/health
# {"status":"ok"}
```

### Step 4: Initialize the Application

Open [http://localhost:3000](http://localhost:3000) in your browser.

On first startup, the app **auto-creates** the SQLite database at `/app/.agenthub-data/agenthub.db` inside the container and seeds 7 built-in agents (Orchestrator, PM, UI Designer, Frontend Engineer, Reviewer, ETF Analyst, FDS Engineer).

### Step 5: Create Your First Organization & Run a Task

1. **Register / Log in** — create an admin account on the welcome screen
2. **Create an organization** — name it (e.g. "My Team") and set up your workspace
3. **Start a new conversation** — click "New Conversation" in the sidebar
4. **Select agents** — include the Orchestrator and any other agents
5. **Run a demo task** — type a prompt like:
   > *"Create a simple TODO app with HTML, CSS, and JavaScript"*
6. **Watch the execution** — streaming responses, tool calls, and file writes appear in real time
7. **Review artifacts** — approved files appear as Artifacts in the conversation; web apps render in a sandboxed iframe

### Viewing Artifacts

Once the task completes:
- Artifacts appear inline in the conversation timeline
- Click on an artifact to expand it — web apps open in a sandboxed iframe, documents render as markdown
- File changes show a diff view with approve/reject buttons
- All artifact versions are tracked with provenance chains

### Stopping the Container

```bash
docker compose down
```

Data persists in the Docker volume. To start fresh:

```bash
docker compose down -v   # ⚠️ This deletes all data
```

### Production Deployment

For production use (PostgreSQL, Redis, HTTPS, backup/restore), see the full **[Docker Deployment Guide](docker-deployment-guide.md)**.

---

## What's Next?

- Read the full **[V1 Feature Guide](v1-feature-guide.md)** for all available features
- Understand the **[Security & Approval Model](security-and-approval.md)** before running agents on real projects
- Check **[Known Issues](known-issues.md)** for current limitations
- Explore the **[Runbooks](runbooks/)** for operational guides

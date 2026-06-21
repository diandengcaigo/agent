# Native Multi-Agent v1 Acceptance Record

## Baseline

- Date: 2026-06-21
- Commit: `2992aaa docs: add real agent multi-agent smoke runbook`
- Browser: in-app browser at `http://localhost:3000/`
- Dev server command: hidden `pnpm dev` process with `AGENTHUB_DATA_DIR=E:\bitdance-agenthub\.agenthub-data`
- SQLite runtime: Node ABI verified with `better-sqlite3 ok for node abi 127`

## Configuration Check

- `GET /api/platform`: `200 {"platform":"windows"}`
- `GET /api/settings`: all model API keys are `null`
- Available local agents:
  - `ag_orchestrator`, adapter `custom`, tools include `plan_tasks`
  - `ag_pm`, adapter `custom`, tools include `fs_read`
  - `ag_designer`, adapter `custom`, tools include `fs_read`
  - `ag_frontend`, adapter `custom`, tools include `fs_read`, `fs_write`, `bash`
  - `ag_reviewer`, adapter `custom`, capabilities include `review`, tools include `fs_read`, `bash`

## Scenario A: Handoff

- Conversation id: not run
- Agents: not run
- Result: blocked before execution
- Event sequence: none
- UI observations: dev server is reachable, but no model provider credentials are configured
- Defects: real custom agents cannot call an LLM until at least one provider API key is configured

## Scenario B: Missing Capability

- Conversation id: not run
- Agents: not run
- Result: blocked before execution
- Event sequence: none
- UI observations: local agent capabilities are sufficient to design the scenario, but model execution is unavailable
- Defects: real custom agents cannot call an LLM until at least one provider API key is configured

## Scenario C: Missing Tool

- Conversation id: not run
- Agents: not run
- Result: blocked before execution
- Event sequence: none
- UI observations: local agent tool assignments are sufficient to design the scenario, but model execution is unavailable
- Defects: real custom agents cannot call an LLM until at least one provider API key is configured

## Decision

- [ ] Accepted for v1 local use.
- [x] Requires model provider configuration before real-agent v1 local acceptance.

## Next Action

Configure at least one model provider in AgentHub settings, then rerun `docs/runbooks/real-agent-smoke.md` and replace this blocked record with observed conversation ids, event sequences, and final acceptance status.

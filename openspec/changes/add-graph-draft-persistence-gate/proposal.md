# Add Graph Draft Persistence Gate

## Why

Graph Runtime Gate already exposes reconstructable graph drafts, but operators cannot freeze a reviewed draft as evidence. The next safe step is persistence without execution: save the current graph draft/version as an append-only project event.

## What Changes

- Add graph draft record contracts.
- Extend Graph Runtime Gate snapshot with saved draft counts.
- Add `POST /api/agentops/graphs` to save the current graph draft for a project.
- Reuse `project_events` and outbox through `appendProjectEvent`.
- Add a manual save action to `/agentops/graphs`.

## Out Of Scope

- New graph database tables.
- Graph execution or node handlers.
- LangGraph adapter wiring.
- AgentRunner dispatch replacement.
- Node retry, checkpoint resume, compensation, or remote runner execution.

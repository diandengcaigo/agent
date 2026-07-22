# Add Graph Draft Review Gate

## Why

Graph drafts can now be saved as append-only evidence, but there is no structured human review gate tied to a saved draft. Before any runtime compile or execution work, operators need an approval-backed review record that references the exact saved draft event/version.

## What Changes

- Add graph draft review contracts.
- Extend Graph Runtime Gate snapshot with draft review counts and latest review approval status.
- Add `POST /api/agentops/graphs/reviews` to request review for the latest or selected saved graph draft.
- Reuse `project_approvals` for the human gate and `project_events` for review-request evidence.
- Add a manual review request action to `/agentops/graphs`.

## Out Of Scope

- Graph execution or compiled runtime plans.
- New `graph_runs` or graph review tables.
- Draft diff UI or React Flow editing.
- LangGraph adapter wiring.
- AgentRunner dispatch replacement, node retry, checkpoint resume, or remote runner execution.

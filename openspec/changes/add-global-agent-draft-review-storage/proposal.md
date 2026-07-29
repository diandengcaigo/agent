## Why

`/agents/new` can generate and create a Nuwa manual agent draft, but it has no global review fact source. The project-scoped queue-gap review gate already uses `project_approvals`, but that table requires a real project id, so manual global drafts need their own storage boundary.

## What Changes

- Add a global `agent_draft_reviews` fact table for `source='user_create_agent'`
- Add a global draft review contract and `POST /api/agents/draft/reviews`
- Write a global `audit_events` row with `projectId=null` whenever a review record is first created
- Add a request-review action to `/agents/new`

## Out of Scope

- Requiring approval before `POST /api/agents`
- Auto-creating, assigning, queueing, or running an agent
- Rewriting project-scoped queue-gap reviews
- Adding skill/MCP/agent-edit approval governance

## Why

P3 global review storage records `/agents/new` manual draft review facts, but the Nuwa creation path can still save the draft as a real agent before approval. The next minimum gate is to require an approved global review for the `/agents/new` path and mark that review executed after agent creation.

## What Changes

- Add resolve support for global agent draft reviews
- Add `POST /api/agents/draft/reviews/[id]/resolve`
- Add optional `draftReviewId` to `POST /api/agents`
- When `draftReviewId` is present, agent creation requires an APPROVED global draft review
- After successful creation, mark the review EXECUTED with the created agent id
- Update `/agents/new` so manual draft creation requires an approved review

## Out of Scope

- Requiring approval for every admin/create-agent entry point
- Project-scoped queue-gap review changes
- Automatic queue assignment or runner dispatch after creation
- Skill/MCP/agent-edit approval governance

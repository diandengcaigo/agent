# Design: Checkpoint Resume Post-Mutation Verify Gate

## First Principles Boundary

After the mutation adapter writes durable intent, the next safe step is not runtime resume. It is to verify that the durable facts agree:

1. A `checkpoint_resume` recovery decision exists.
2. The referenced resume approval is `EXECUTED`.
3. The `checkpoint.resume.executed` project event exists.
4. The event outbox has a replay entry for that audit event.
5. Graph projection reports the mutation as executed.

## Behavior

The service is read-only. If any check fails, it returns `blocked` with concrete reasons. It does not append repair events, modify approval status, create decisions, restore checkpoints, or dispatch runners.

## API

`GET /api/agentops/graphs/replay/resume-verifications?projectId=...&approvalId=...`

The response returns the verification DTO with check details and linked evidence ids.

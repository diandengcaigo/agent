# Add Replay Execution Candidate Gate

## Why

Replay approval now records that an operator approved a checkpoint replay preview, but the system still needs a safe pre-execution projection that says whether the approved approval could become a future resume action. This must remain a candidate gate and must not resume execution.

## What Changes

- Add a replay execution candidate DTO derived from existing `checkpoint_replay_approval` approvals.
- Add a read-only service and GET API for the candidate projection.
- Project candidate readiness into the Graph Runtime Gate snapshot and page.
- Update the roadmap status after validation.

## Out Of Scope

- No checkpoint resume.
- No AgentRunner dispatch, node retry, queue mutation, lease mutation, or recovery decision writes.
- No new runtime table.
- No LangGraph adapter integration.

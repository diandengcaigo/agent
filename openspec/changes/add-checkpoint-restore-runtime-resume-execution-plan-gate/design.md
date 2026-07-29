# Design

## First Principles Boundary

An execution plan is not execution. The runtime resume plan only makes the next mutation shape reviewable. It must be deterministic, evidence-backed, and explicit about domains that remain unchanged.

The plan reads:

- checkpoint restore runtime resume readiness
- checkpoint restore decision, checkpoint id, and resume approval id
- restored projection version and event cursor
- forbidden runtime actions carried from checkpoint restore audit evidence

It returns a deterministic idempotency key:

`checkpoint_restore_runtime_resume:{projectId}:{checkpointId}:{checkpointRestoreDecisionId}:{resumeApprovalId}`

It performs no writes.

## Planned Domains

The gate models:

- restored projection as read-only input
- AgentRunner dispatch as unchanged
- runner queue as unchanged
- task and worker leases as unchanged
- LangGraph adapter execution as unchanged
- audit evidence as a future write owned by a later mutation gate

## Validation Checks

The plan returns `ready` only when:

- runtime resume readiness is `ready`
- deterministic idempotency key is derivable
- restored projection is available
- write order is present
- rollback prerequisites are present
- human confirmation points are present
- AgentRunner dispatch remains gated
- LangGraph adapter execution remains gated

Any failed check returns `blocked` with explicit reasons.

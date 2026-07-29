# Design

## Boundary

The retry execution plan gate depends only on lifecycle recovery post-mutation verification. It reads the verification DTO and derives future retry metadata. It does not read/write runner queues directly and does not call AgentRunner or LangGraph.

## Ready Criteria

The plan is `ready` only when:

- recovery post-mutation verification is `ready`,
- recovery intent audit event exists,
- recovery intent replay outbox exists,
- failed run id is present,
- retry execution idempotency key can be derived,
- operator confirmation points are declared,
- a separate retry mutation gate is required,
- retry, requeue, lease mutation, and LangGraph execution remain forbidden.

## Idempotency

The retry execution idempotency key is derived from the verified recovery intent audit event id. This keeps the plan stable even if lower-level dry-run checks would now report duplicate mutation evidence.

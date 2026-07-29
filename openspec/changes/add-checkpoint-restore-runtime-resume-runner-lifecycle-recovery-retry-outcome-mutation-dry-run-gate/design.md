# Design

## Boundary

The retry outcome mutation dry-run depends on the lifecycle recovery retry outcome recovery execution plan. It reads the plan and existing project events to detect duplicate retry outcome mutation idempotency. It does not write any row and does not invoke runtime execution.

## Ready Criteria

The dry-run is `ready` only when:

- retry outcome recovery execution plan is `ready`,
- retry outcome recovery execution idempotency key exists,
- retry outcome mutation dry-run idempotency key can be derived,
- no existing project event uses that idempotency key,
- retry outcome approval remains `APPROVED`,
- expected future effects are declared,
- runner retry, requeue, lease mutation, and LangGraph execution remain forbidden.

## Simulated Effects

The dry-run declares future event/outbox evidence and retry outcome recovery evidence preparation as `future_mutation_only`, and declares runner retry, task requeue, lease mutation, and LangGraph execution as forbidden during dry-run.

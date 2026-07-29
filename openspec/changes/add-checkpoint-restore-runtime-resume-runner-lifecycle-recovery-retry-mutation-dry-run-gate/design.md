# Design

## Boundary

The retry mutation dry-run depends on the lifecycle recovery retry execution plan. It reads the plan and existing project events to detect duplicate retry mutation idempotency. It does not write any row and does not invoke runtime execution.

## Ready Criteria

The dry-run is `ready` only when:

- retry execution plan is `ready`,
- retry execution idempotency key exists,
- retry mutation dry-run idempotency key can be derived,
- no existing project event uses that idempotency key,
- retry request includes source run context,
- expected future effects are declared,
- operator confirmation remains required,
- retry, requeue, lease mutation, and LangGraph execution remain forbidden.

## Simulated Effects

The dry-run declares future event/outbox evidence and retry request preparation as `future_mutation_only`, and declares runner retry, task requeue, lease mutation, and LangGraph execution as forbidden during dry-run.

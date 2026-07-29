# Design

## First Principles Boundary

Runtime resume readiness is not runtime resume. The gate only answers whether the restored projection and local runtime guards are coherent enough to consider a later, separately approved execution adapter.

The gate reads:

- checkpoint restore post-adapter verification
- restored projection version and event cursor
- source resume approval status
- project task leases
- worker leases
- forbidden runtime actions carried forward from checkpoint restore audit evidence

It writes nothing and does not attempt to release leases, update tasks, enqueue runner work, retry nodes, or invoke LangGraph.

## Readiness Checks

The gate returns `ready` only when all required checks pass:

- post-adapter verification is `ready`
- restored projection has project version
- restored projection has latest event cursor
- resume approval is `EXECUTED`
- no active task lease is present
- no active worker lease is present
- AgentRunner dispatch remains forbidden
- LangGraph adapter execution remains forbidden

Any failed check returns `blocked` with explicit reasons.

## Reuse

This change reuses existing project approvals, project tasks, worker leases, recovery decisions, project events, graph runtime projections, Drizzle reads, Zod contracts, and route test patterns. No new storage, queue, workflow engine, or graph runtime dependency is introduced.

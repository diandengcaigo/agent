# Add Checkpoint Restore Runtime Resume Post-Mutation Verify Gate

## Why

Runtime resume planned evidence is a durable handoff, but it must be verified before any future runner resume gate. Operators need a read-only verification step that proves the planned audit event, replay outbox, graph projection, and forbidden runtime actions are coherent.

## What Changes

- Add a checkpoint restore runtime resume post-mutation verification contract after runtime resume mutation adapter.
- Add a read-only service and GET API that verify planned audit evidence, replay outbox evidence, payload completeness, graph projection status, and runtime forbidden actions.
- Project verification status into `/agentops/graphs`.
- Keep the gate read-only: it does not dispatch AgentRunner, mutate queues/tasks/leases, write repair events, or call LangGraph.

## Out Of Scope

- No AgentRunner dispatch.
- No runner queue, task, worker lease, or task status mutation.
- No LangGraph adapter execution.
- No repair event or outbox write.
- No new database table or dependency.

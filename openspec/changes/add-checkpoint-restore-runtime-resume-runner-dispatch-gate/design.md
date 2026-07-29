# Design

## Boundary

This gate prepares the minimal run boundary for a future dispatch mutation. It does not call `AgentRunner.run()`, enqueue BullMQ work, enqueue native dispatch queue work, or mutate leases.

## Required Inputs

The gate is ready only when all of the following are true:

- Post-dispatch verification is ready.
- Project has a `primaryConversationId`.
- The conversation exists.
- A workspace exists for the conversation.
- A user trigger message exists in the conversation.
- A concrete runner agent id is resolved from the conversation.

## Candidate Run Args

When ready, the gate returns candidate run args with `agentId`, `conversationId`, `triggerMessageId`, and an override prompt carrying checkpoint restore runtime lineage. The next mutation gate may use those args after a kill switch and idempotency recheck.

## Non-Goals

- No AgentRunner invocation.
- No BullMQ or native dispatch queue enqueue.
- No task or worker lease mutation.
- No LangGraph adapter call.

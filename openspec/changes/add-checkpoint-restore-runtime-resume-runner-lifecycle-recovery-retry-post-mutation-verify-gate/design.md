# Design

## Principles

- Verification is read-only.
- The retry mutation adapter remains the only writer for retry intent evidence.
- Verification checks the retry requested project event, replay outbox, payload completeness, graph projection, and forbidden runtime actions.
- Any missing evidence returns `blocked`; verification does not create repair events.
- Actual runner retry remains outside this gate.

## Checked Evidence

- `checkpoint.restore.runtime_runner.lifecycle_recovery.retry_requested` project event.
- `project_replay` outbox row for the retry requested event.
- Payload fields covering dry-run id, retry idempotency key, retry execution plan, recovery evidence, source run, expected effects, forbidden actions, and execution policy.
- Graph projection status `executed`.

## Forbidden Runtime Actions

The gate does not call AgentRunner, dispatch remote runner work, requeue tasks, mutate runner/task/worker leases, write repair events/outbox rows, or call LangGraph.

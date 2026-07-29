## Why

P3 unified approval gate protects `/agents/new`, but global manual draft reviews are still only visible inside the local creation wizard state. Operators need a durable management surface to find requested, approved, rejected, and executed reviews without creating agents or touching runtime queues.

## What Changes

- Add list support for global agent draft reviews.
- Add `GET /api/agents/draft/reviews` with bounded limit and optional status filter.
- Add `/agents/reviews` review management surface with approve/reject controls for `REQUESTED` reviews.
- Add an Agent Library entry point to the management surface.

## Non-Goals

- No automatic agent creation from the management surface.
- No task assignment, queue mutation, runner dispatch, or graph execution.
- No migration of generic create/import/edit flows into the `/agents/new` approval gate.

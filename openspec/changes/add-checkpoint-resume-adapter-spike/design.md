# Checkpoint Resume Adapter Spike Design

## First Principles

Checkpoint resume is not a UI button. It is a state transition that can invalidate task state, event cursors, approvals, and runner assumptions. The smallest safe next step is a non-mutating adapter spike that answers whether the system has enough evidence to implement the adapter.

The spike is ready only when the replay resume execution gate is ready. It still does not execute resume.

## Reuse Boundary

Reuse existing AgentHub primitives:

- `project_approvals` for human authorization evidence.
- replay dry-run and resume execution gate DTOs for preconditions.
- existing recovery-service concepts for checkpoint references.
- OpenSpec for the contract gate.

Custom code remains limited to AgentHub-specific adapter boundaries, audit fields, rollback requirements, and UI projection.

## Output

The spike returns:

- adapter target action: `checkpoint_resume`
- schema decision: add/confirm a `checkpoint_resume` recovery decision before real mutation
- version guard: expected approval version and single-project/single-checkpoint scope
- audit plan and rollback plan
- blocked reasons
- forbidden runtime actions that remain out of scope

## Runtime Boundary

No write is performed in this slice. The future implementation must be a separate gated change.

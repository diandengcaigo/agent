# Design

## Approach

The action gate derives candidates from the existing Autopilot triage snapshot. It does not query or mutate recovery state directly. This keeps the first action-gate slice deterministic and reversible.

## Candidate Rules

- `release_lease` with a project id maps to `release_expired_leases` and `requires_human_approval`.
- `requeue_task` with a project id maps to `requeue_failed_tasks` and `requires_human_approval`.
- `collect_evidence` maps to `dry_run_only` with no side effect.
- `retry_run` maps to `blocked` until an idempotent run retry endpoint exists.
- `manual_review`, high-risk, or unscoped issues remain blocked.

## Safety

The service only returns a target endpoint and next step. It does not call project recovery POST routes, update tasks, update leases, retry runs, or invoke tools.

## Reuse

This slice reuses the existing triage service, project recovery endpoint boundary, zod contracts, Next App Router, and existing UI cards.

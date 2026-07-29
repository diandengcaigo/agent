# Add Project Agent Gap Fit Scoring Gate

## Why

The project queue-gap proposal gate can now explain uncovered work and generate a reviewed draft proposal, but it still treats every uncovered gap as equally viable. P3 in the roadmap explicitly requires a fidelity / fit score before any candidate agent can move closer to runtime. The next safe step is a deterministic scoring gate that stays read-first and blocks weak candidates.

## What Changes

- Extend project queue-gap draft records with fit score, fit band, and fit reasons.
- Add deterministic fit scoring inside the project capability service.
- Block low-fit queue-gap candidates from generating reviewed draft proposals.
- Show fit state in the project capability UI so operators can see why a candidate is blocked or review-only.

## Out Of Scope

- Creating or assigning real agents.
- Persisting scoring history.
- Approval writes or review decision records.
- Automatic runtime execution.

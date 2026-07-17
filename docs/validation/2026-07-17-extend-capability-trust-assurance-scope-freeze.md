# Extend Capability Trust Assurance Scope Freeze

- Change: `extend-capability-trust-assurance`
- Date: 2026-07-17
- Status: Scope Freeze / Review Record

## Review summary

This record freezes the next trust-assurance slice as a separate change after
`add-capability-trust-metadata` was completed, archived, and pushed.

The next slice is intentionally narrower than the archived trust-metadata POC:

- publisher and issuer verification
- digest and signature-backed integrity state
- standardized evidence for audit and replay
- revocation and expiration state
- parent-version trust chain handling
- trust filtering in the federated directory
- pre-install risk grading in the supply-chain view

## Explicit exclusions

This scope freeze keeps the following outside the change boundary:

- signing infrastructure
- certificate authority or certificate lifecycle management
- cross-organization trust-root governance
- marketplace replacement
- new mutation flows
- settlement, reputation, or metering

## Current state

This change is not yet implementation-authorized.
It exists to define the follow-up boundary so implementation can start later
without reopening the archived trust-metadata POC.

## Preservation notes

Unrelated workspace changes remain untouched and outside this freeze:

- `package.json`
- `pnpm-lock.yaml`
- `DESIGN.md`
- `docs/obsidian/`
- `docs/research/`
- `docs/validation/2026-07-17-design-governance-pilot.md`
- `scripts/create-obsidian-daily-note.mjs`
- `scripts/create-obsidian-summary-note.mjs`
- `scripts/sync-obsidian-vault.mjs`

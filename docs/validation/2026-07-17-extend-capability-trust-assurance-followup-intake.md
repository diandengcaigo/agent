# Extend Capability Trust Assurance Follow-up Intake

- Change: `extend-capability-trust-assurance`
- Date: 2026-07-17
- Status: Review PASS / Follow-up Intake READY

## Intake summary

The trust-assurance freeze has enough evidence to define a first implementation
slice without reopening the archived trust-metadata POC.

This intake does not authorize implementation. It records the smallest useful
next slice that can be planned from the current evidence set.

## Recommended first slice

Start with the lowest-risk, highest-clarity items:

1. normalize the evidence presentation for capability trust review;
2. surface verified publisher and issuer state where current source records
   already allow it;
3. project revocation and expiration state in the detail view;
4. expose replay-ready verification evidence in a read-only form.

## Deferred after that

- digest and signature-backed integrity state where available
- trust-assurance filtering in the federated directory
- pre-install risk grading in the supply-chain view
- audit / replay views for normalized verification evidence

## Intake findings

1. The repository already has enough vocabulary to support the first slice.
2. The remaining work is presentation and normalization, not new trust
   primitives.
3. Signature infrastructure and trust-root governance should remain separate.
4. The directory and supply-chain views are the right reuse boundaries.

## Readiness notes

- The follow-up slice can be estimated without changing the archived POC.
- Any implementation should keep the current read-first projection posture.
- Anything involving signing infrastructure or certificate lifecycle should be
  scoped out again before implementation starts.

## Preservation notes

Unrelated workspace changes remain untouched and outside this intake:

- `package.json`
- `pnpm-lock.yaml`
- `DESIGN.md`
- `docs/obsidian/`
- `docs/research/`
- `docs/validation/2026-07-17-design-governance-pilot.md`
- `scripts/create-obsidian-daily-note.mjs`
- `scripts/create-obsidian-summary-note.mjs`
- `scripts/sync-obsidian-vault.mjs`

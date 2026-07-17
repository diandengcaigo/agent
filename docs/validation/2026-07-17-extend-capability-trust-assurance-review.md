# Extend Capability Trust Assurance Review

- Change: `extend-capability-trust-assurance`
- Date: 2026-07-17
- Status: Review PASS / Scope Freeze CONFIRMED

## Review summary

This review confirms that the next trust-assurance slice should stay separate
from the archived trust-metadata POC.

The current repository already exposes enough source signals to justify the
follow-up boundary, but not enough to collapse the next phase into the archived
projection work.

## Inventory of existing signals

Observed in current V8 and V9 surfaces:

- `trustLevel`
- `trustDecision`
- `trustDecisionReason`
- `trustPolicyVersion`
- `trustReview`
- `verificationStatus`
- `revocationStatus`
- `evidenceRefs`
- `evidenceSnapshotHash`
- `signatureStatus`
- `riskLevel`
- `replayReference`
- `publisher`
- `issuer`
- `artifactDigest`
- `versionTrustChain`
- `trustRequirement`

These signals appear across:

- V8 federation partner trust views
- V8 compliance evidence and replay surfaces
- V8 industry pack metadata
- V9 directory and supply-chain projections
- V9 federated execution / cost / settlement-adjacent trust surfaces

## Review findings

1. The repository already has durable trust and evidence vocabulary.
2. The archived trust-metadata POC only projected the shallow capability bundle.
3. The next phase can focus on assurance, not on inventing new trust primitives.
4. Signing infrastructure, certificate lifecycle, and trust-root governance are
   still missing from the current source model and should remain excluded.
5. Directory-side trust filtering and pre-install risk grading are the most
   plausible next-product behaviors once evidence fields are normalized.

## Freeze decision

Keep `extend-capability-trust-assurance` as a frozen follow-up scope.

That means:

- implementation is not authorized yet;
- the scope is narrow enough to estimate later;
- the scope remains separate from the archived trust-metadata POC;
- future work should start with evidence normalization, not with signing
  infrastructure.

## Preservation notes

Unrelated workspace changes remain untouched and outside this review:

- `package.json`
- `pnpm-lock.yaml`
- `DESIGN.md`
- `docs/obsidian/`
- `docs/research/`
- `docs/validation/2026-07-17-design-governance-pilot.md`
- `scripts/create-obsidian-daily-note.mjs`
- `scripts/create-obsidian-summary-note.mjs`
- `scripts/sync-obsidian-vault.mjs`

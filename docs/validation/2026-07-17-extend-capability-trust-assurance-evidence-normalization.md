# Extend Capability Trust Assurance Evidence Normalization

- Change: `extend-capability-trust-assurance`
- Date: 2026-07-17
- Status: Review PASS / Evidence Normalization CONFIRMED

## Review summary

The repository already exposes the evidence and trust signals needed for the
next assurance slice. This review records how those signals should be grouped
for audit and replay use without introducing a new runtime or policy engine.

## Normalized signal groups

### Identity and trust review

- `publisher`
- `issuer`
- `trustLevel`
- `trustDecision`
- `trustDecisionReason`
- `trustPolicyVersion`
- `trustReview`

### Artifact and integrity

- `artifactDigest`
- `signatureStatus`
- `verificationStatus`

### Lifecycle and revocation

- `revocationStatus`
- `expiresAt`
- `capabilityStatus`
- `trustRequirement`

### Evidence trail and replay

- `evidenceRefs`
- `evidenceSnapshotHash`
- `replayReference`
- `versionTrustChain`

### Risk and gating

- `riskLevel`
- `approvalStatus`
- `executionStatus`
- `inputClassification`

## Normalization rule

For the next trust-assurance phase, these fields should be normalized into a
readable evidence record that can answer:

1. who the capability came from;
2. how the artifact was verified;
3. whether the record is revoked, expired, or still active;
4. which evidence supports the decision;
5. how to replay or audit the result later.

## Review findings

1. Current V8 federation records already provide `evidenceSnapshotHash`,
   `verificationStatus`, revocation signals, and expiration data.
2. Current V9 execution records already provide `signatureStatus` and
   `replayReference`.
3. Current capability trust metadata already provides publisher, issuer,
   digest, evidence refs, and version-chain projection.
4. The next phase should standardize presentation and routing of those fields,
   not invent new trust primitives.

## Outcome

Evidence normalization is now sufficiently documented to keep
`extend-capability-trust-assurance` frozen and implementation-ready for a later
slice.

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

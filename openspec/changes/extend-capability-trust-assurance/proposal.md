# Proposal: Extend Capability Trust Assurance

## Problem

Capability trust metadata is now visible in the V9 directory and supply-chain
surfaces, but the current projection is intentionally shallow.

Operators still lack a stronger assurance layer for higher-confidence decisions:

- whether the publisher or issuer identity is verified;
- whether the artifact digest is backed by a signature or stronger integrity
  proof;
- whether the evidence bundle is standardized enough for audit and replay;
- whether revocation, expiration, and parent-version trust state are explicit;
- whether the directory can use those signals to filter or grade risk before
  install.

## Goal

Freeze the next assurance scope as a separate change that can later extend the
existing trust metadata projection without reopening the archived POC.

The next slice should stay narrow and read-first:

- verify publisher and issuer identity where the current source evidence allows
  it;
- standardize trust evidence and version-chain presentation;
- project digest, signature, revocation, and expiration state where already
  available;
- support trust-based filtering and pre-install risk grading in the federated
  directory;
- keep all of this separate from signing infrastructure, certificate
  management, and cross-organization trust-root work.

## Target state

- `/v9/directory` can surface stronger trust-assurance signals for capability
  discovery.
- `/v9/supply-chain` can explain why a capability is trusted, limited, revoked,
  expired, or blocked.
- Evidence projection remains read-only and derived from existing records.
- Any future signing or verification system is scoped separately.

## Dependencies

- the archived `add-capability-trust-metadata` projection;
- existing V9 directory and supply-chain surfaces;
- existing V8 federation, skill, and industry-pack records;
- existing evidence, audit, and feature-flag boundaries;
- existing installation and lifecycle projections.

## Scope freeze questions

1. Which trust signals are actually available from current source records?
2. Which of those signals should remain projection-only versus becoming
   enforceable gates?
3. Which evidence fields need normalization before they can support audit or
   replay?
4. Which directory filters should expose trust-assurance state without becoming
   a new policy engine?

## Exit criteria

- The next scope is separated from the archived trust-metadata POC.
- The work can be implemented without introducing a new signing service or
  trust-root system.
- The future change boundary is explicit enough to support implementation
  planning.

## Explicitly out of scope

- signing infrastructure;
- certificate authority management;
- cross-organization trust-root governance;
- new marketplace or registry replacement;
- install / publish / invoke mutation flows;
- settlement, reputation, or metering.

# Design: Extend Capability Trust Assurance

## Overview

This change is a scope-freeze artifact for the next trust-assurance phase.

It does not add implementation yet. Instead, it defines the shape of the next
slice so the team can plan without reopening the archived POC.

## Planned assurance layers

- Identity assurance: publisher and issuer verification state.
- Artifact assurance: digest, signature, and integrity proof signals.
- Evidence assurance: normalized evidence refs and replayable audit bundles.
- Lifecycle assurance: revocation, expiration, and parent-version trust state.
- Decision assistance: directory filtering and pre-install risk grading.

## Reuse boundaries

The future implementation should continue to reuse:

- V9 directory and supply-chain surfaces;
- V8 federation, skill, and industry-pack source records;
- current audit and feature-flag boundaries;
- existing org isolation and read-first projection patterns.

## Hard boundaries

- No new signing infrastructure in this scope.
- No certificate management in this scope.
- No cross-org trust-root system in this scope.
- No policy engine replacement in this scope.
- No mutation flow in this scope.

## Design constraints

- Projection data must remain explainable from existing source evidence.
- Missing trust assurance fields should degrade to explicit unknown or
  not-declared states.
- Any future enforceable gate should be introduced separately from the
  projection layer.
- The directory should present assurance signals in a way that supports review
  without hiding the source records.

## Open questions

- Which evidence fields are stable enough to standardize first?
- Which signals are informational only versus gating candidates?
- Which trust states should be shown in the directory card versus the detail
  view?
- What minimum audit replay data is needed before implementation begins?

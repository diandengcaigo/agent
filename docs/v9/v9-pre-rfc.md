# AgentHub V9 Pre-RFC

## Status

- V9 Name: Autonomous Enterprise Agent Platform [PROVISIONAL]
- V9 Positioning: Enterprise orchestration and packaging layer above the stabilized V8 runtime [PROVISIONAL]
- V9 Objective: Turn the shipped V8 capability set into a platform that packages enterprise work, evidence, and partner workflows end to end [PROVISIONAL]
- Target Users: Platform operators, customer admins, support owners, and partner admins [PROVISIONAL]
- Major Capability Themes: Ecosystem packaging, customer stabilization, partner onboarding, commercial ops, and platform hardening [INFERRED]
- Recommended Branch Model: `develop/v9` plus `feature/v9-wp*` and `release/v9.0.0-*` [PROVISIONAL]
- Activation Gates: V9 Positioning confirmed, V9 Master Plan approved, scope frozen, initial OpenSpec classification complete, architecture review pass, V8 maintenance boundary locked, baseline validation pass, initial customer scenarios confirmed, and release target governance defined [PROVISIONAL]
- Candidate OpenSpecs: `docs/v9/v9-openspec-classification-ledger.md` [CONFIRMED]
- Dependencies on V8: V8 GA tag, V8 post-GA maintenance, release evidence, support evidence, and the shipped V8 runtime surfaces [CONFIRMED]
- Explicitly Out of Scope: V8 backports, duplicate runtimes, ungoverned marketplace behavior, direct code execution, and feature implementation before scope freeze [CONFIRMED]

## Known facts

- V8 GA is complete and the `v8.0.0` tag is immutable.
- V8 post-GA maintenance is the current active boundary.
- V9 activation has not started yet.

## Locked statements

- The working V9 positioning is provisional, not final.
- The current V9 intent is to build above the shipped V8 platform, not to re-open V8 scope.
- The current V9 candidate set is derived from the classification ledger and not yet frozen.

## Guidance

- Do not create `develop/v9` until the V9 positioning, master plan, and activation gates are confirmed.
- Do not freeze scope before candidate OpenSpecs are classified.
- Do not treat this document as a feature plan.

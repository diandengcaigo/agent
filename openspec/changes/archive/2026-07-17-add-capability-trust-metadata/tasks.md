# Tasks: Capability Trust Metadata

## First POC

- [x] Bind the change to the current V9 trust / provenance projection surfaces.
- [x] Inventory the current trust metadata sources for skill, pack, federation,
  and trusted marketplace records.
- [x] Define the projected trust bundle fields and fallback rules.
- [x] Extend the V9 capability projection to surface publisher, issuer, digest,
  verification status, revocation status, evidence refs, and version chain.
- [x] Extend the directory capability projection with the same trust bundle.
- [x] Add focused tests for the trust bundle projection and fallback behavior.
- [x] Add Playwright coverage for the capability detail trust metadata path.
- [x] Confirm no new runtime, signing service, or mutation flow is introduced.
- [x] Confirm the UI stays within the existing AgentHub design system.
- [x] Confirm the API and projection use existing auth, audit, and feature flag
  conventions.

## Beta follow-up

- [ ] Enrich issuer identity and publisher attribution where source evidence is
  available.
- [ ] Add trust-chain drilldowns if the current detail view proves too shallow.
- [ ] Separate any future signing or verification service into its own scope if
  the projection needs stronger guarantees.

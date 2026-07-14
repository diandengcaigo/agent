# AgentHub V9 Pre-RFC

> Strategic input record. The formal RFC lives in [`docs/v9/v9-rfc.md`](./v9-rfc.md).

## Status

- V9 Name: Federated Agent Business Network [PROVISIONAL]
- 中文定位: 跨组织 Agent 商业协作网络 [PROVISIONAL]
- V9 Positioning: A trusted cross-organization network that lets companies and partners publish, discover, run, measure, and settle agent capabilities across verified boundaries. [PROVISIONAL]
- V9 Objective: Connect the shipped V8 capability platform into a measurable, reusable, and billable inter-organization agent network. [PROVISIONAL]
- Primary Users: Platform operators, partner admins, customer admins, finance / ops owners, and support owners. [PROVISIONAL]
- Primary Business Loop: Partner onboarding -> trust boundary -> publish capabilities -> discovery -> install or invoke -> federated execution -> evidence verification -> cost attribution -> budget control -> settlement -> reputation / renewal. [CONFIRMED]
- Major Capability Themes: Trusted federation runtime, reusable capability supply chain, and agent commerce / settlement. [CONFIRMED]
- Recommended Branch Model: `develop/v9` plus `feature/v9-wp*` and `release/v9.0.0-*` [PROVISIONAL]
- Activation Gates: V9 Positioning confirmed, V9 Master Plan approved, scope frozen, initial OpenSpec classification complete, architecture review pass, V8 maintenance boundary locked, baseline validation pass, initial customer scenarios confirmed, and release target governance defined. [CONFIRMED]
- Candidate OpenSpecs: `docs/v9/v9-openspec-classification-ledger.md` [CONFIRMED]
- Dependencies on V8: V8 GA tag, V8 post-GA maintenance, release evidence, support evidence, and the shipped V8 runtime surfaces. [CONFIRMED]
- Explicitly Out of Scope: V8 backports, duplicate runtimes, ungoverned marketplace behavior, direct code execution, native payment gateway/invoice/tax engine, and feature implementation before scope freeze. [CONFIRMED]

## Known facts

- V8 GA is complete and the `v8.0.0` tag is immutable.
- V8 post-GA maintenance is the current active boundary.
- V9 activation has not started yet.

## Locked statements

- The working V9 positioning is provisional, not final.
- The current V9 intent is to build a federated business network above the shipped V8 platform, not to re-open V8 scope.
- The current V9 candidate set is derived from the classification ledger and not yet frozen.

## Strategic directions

### Direction A: Trusted Federation Runtime

- Source anchor: `add-federation-partner-onboarding`
- Focus: partner lifecycle, trust evidence, runtime boundary, credential lifecycle, federated routing, evidence exchange, pause / revoke, and SLA / reputation.

### Direction B: Reusable Capability Supply Chain

- Source anchors: `add-skill-evolution`, `add-industry-packs`
- Focus: skill versioning, validation, pack composition, compatibility, installation, upgrade, provenance, usage tracking, and deprecation.

### Direction C: Agent Commerce & Settlement

- Source anchor: `add-commercialization`
- Focus: metering, cost allocation, settlement records, commercial evidence, budget control, dispute / adjustment, and ROI reporting.

## Guidance

- Do not create `develop/v9` until the V9 positioning, master plan, and activation gates are confirmed.
- Do not freeze scope before candidate OpenSpecs are classified.
- Do not treat this document as a feature plan.

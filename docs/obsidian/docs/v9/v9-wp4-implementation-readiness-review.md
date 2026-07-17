# AgentHub V9 WP4 Implementation Readiness Review

## Review status

| Field | Value |
|---|---|
| Review ID | WP4-IRR-001 |
| Work Package | WP4 — Usage Metering, Budget Control, Cost Attribution, and Dispute-ready Lineage |
| OpenSpec Change | `add-federated-usage-metering-cost-attribution` |
| Review State | APPROVED |
| OpenSpec Validation | PASS |
| Scope Intake | COMPLETE |
| Target Stage | FIRST POC |
| Implementation | IN PROGRESS |
| Feature Branch | `feature/v9-wp4-usage-metering-cost-attribution` |

## Review criteria

| Criterion | Requirement | Current Document | Finding | Result |
|---|---|---|---|---|
| Scope frozen enough for implementation planning | WP4 intake record must define the closed first slice | `docs/v9/v9-wp4-scope-intake-record.md` | The first POC scope is frozen at the cost boundary and excludes settlement, reputation, and payment behavior. | APPROVED |
| OpenSpec consistency | Proposal, design, tasks, and spec must align | `openspec/changes/add-federated-usage-metering-cost-attribution/*` | Proposal, design, tasks, and spec describe the same usage, budget, and attribution control plane. | APPROVED |
| Reuse-first policy | Existing V8 surfaces remain the source of truth | `docs/v9/v9-wp4-scope-intake-record.md` | Reuse sources are explicit and no second metering or cost runtime is allowed. | APPROVED |
| Dependency and compatibility gate | Any new dependency must be justified and compatible | `docs/v9/v9-wp4-scope-intake-record.md` | Candidate dependencies, license notes, and compatibility notes are recorded. | APPROVED |
| No new runtime | WP4 must not create metering, cost, settlement, or reputation runtimes | `docs/v9/v9-wp4-scope-intake-record.md` | The scope explicitly prohibits new metering, cost, settlement, or reputation runtimes. | APPROVED |
| Security and sovereignty gate | Data sovereignty and credential isolation must be explicit | `docs/v9/v9-rfc.md`, `docs/v9/v9-wp4-scope-intake-record.md` | Data sovereignty, credential boundaries, and evidence integrity remain frozen in the scope record. | APPROVED |
| Dispute-lineage gate | Cost lineage must remain verifiable and non-redundant | `docs/v9/v9-rfc.md`, `openspec/changes/add-federated-usage-metering-cost-attribution/specs/federated-usage-metering-cost-attribution/spec.md` | Usage, execution, budget, cost, and evidence references are linked without exposing raw inputs or settlement behavior. | APPROVED |
| Controlled commerce exclusion | Settlement and reputation remain out of scope | `docs/v9/v9-wp4-scope-intake-record.md` | WP4 does not introduce settlement, reputation, or payment behavior. | APPROVED |

## Findings

- WP4 readiness review is approved.
- The record confirms the slice is small enough to implement without changing
  the runtime model.
- Security, data sovereignty, dispute lineage, and budget isolation are
  explicit gate conditions rather than deferred concerns.

## Decision

WP4 Implementation Readiness: APPROVED

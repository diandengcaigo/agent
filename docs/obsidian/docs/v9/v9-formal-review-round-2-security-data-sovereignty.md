# AgentHub V9 RFC Formal Review - Round 2: Security / Data Sovereignty

## Review status

| Field | Value |
|---|---|
| RFC Formal Review | IN PROGRESS |
| Strategic / Scope Review | PASS |
| Security / Data Sovereignty Review | PASS |
| Customer / Partner Scenario Review | NOT STARTED |
| V9 Activation | NOT APPROVED |
| V9 Implementation | NOT STARTED |
| develop/v9 | NOT CREATED |

## Review record

| Review ID | Security Domain | RFC Requirement | Current Document | Finding | Risk Level | Required Change | Blocking Status | Owner Document | Closure Evidence | Result |
|---|---|---|---|---|---|---|---|---|---|---|
| SDRV-01 | Cross-organization data classification and ownership | Explicit ownership, processing, allowed use, storage, retention, deletion, export, and dispute handling for each data class | `docs/v9/v9-rfc.md` §4 Security / Data Sovereignty Baseline | The RFC now classifies organization-owned data, partner-owned data, shared execution input, derived artifacts, execution evidence, usage / cost metadata, settlement metadata, reputation data, and credentials / secrets with ownership and handling rules. | High | No further change required for this review round. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 data-class table | PASS |
| SDRV-02 | Data sovereignty and residency boundary | State which data may cross organizations, which must stay local, which may be summarized, and whether cross-region or cross-country transfer is allowed | `docs/v9/v9-rfc.md` §4 Security / Data Sovereignty Baseline | The RFC now uses default deny, minimum necessary transfer, and explicit policy / contract approval for cross-region or cross-country movement. | High | No further change required for this review round. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 residency rules | PASS |
| SDRV-03 | Trust and runtime boundary | Define caller org, provider org, federation control plane, execution runtime, evidence boundary, credential boundary, and artifact return boundary | `docs/v9/v9-rfc.md` §4 Security / Data Sovereignty Baseline; `docs/v9/v9-master-execution-plan.md` | The RFC now states that V9 only adds cross-org orchestration, trust, and evidence exchange, and does not create new task, approval, or artifact runtimes. | High | No further change required for this review round. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 trust/runtime boundary | PASS |
| SDRV-04 | Credentials and identity isolation | Cover org identity, partner identity, service identity, short-lived credentials, issuance, rotation, revocation, expiry, least privilege, and audit | `docs/v9/v9-rfc.md` §4 Security / Data Sovereignty Baseline | The RFC now forbids shared long-lived master keys, token leakage into artifacts or evidence, caller token sharing with partners, and admin identity reuse across orgs. | High | No further change required for this review round. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 identity and credential isolation | PASS |
| SDRV-05 | Cross-organization execution authorization | Bind caller org, provider org, approved capability, approved scope, input classification, policy decision, budget boundary, execution window, evidence requirements, and revocation status | `docs/v9/v9-rfc.md` §4 Security / Data Sovereignty Baseline | The RFC now requires every federated execution to carry the full approval tuple and keeps unapproved autonomous cross-org execution as a non-goal. | High | No further change required for this review round. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 execution authorization | PASS |
| SDRV-06 | Evidence authenticity and anti-tamper | Define evidence producer, consumer, execution ID, capability version, policy version, hashes, timestamps, signature or attestation, replay reference, and retention | `docs/v9/v9-rfc.md` §4 Security / Data Sovereignty Baseline | The RFC now treats evidence as verifiable but non-equivalent to raw data, and prevents sensitive input disclosure or overexposure of internal implementation detail. | High | No further change required for this review round. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 evidence authenticity | PASS |
| SDRV-07 | Deletion, revocation, and exit mechanisms | Define stop-call behavior, in-flight handling, credential revocation, cache and temp deletion, evidence retention, installed capability expiry, artifact access, and dispute freezing | `docs/v9/v9-rfc.md` §4 Security / Data Sovereignty Baseline | The RFC now requires immediate stop of new calls, policy-bound in-flight handling, credential revocation, deletion or sealing of temporary data, and dispute-aware settlement freezing. | High | No further change required for this review round. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 deletion / exit rules | PASS |
| SDRV-08 | Security failure modes and activation blockers | Data ownership clarity, residency clarity, scope-limited access, revocation reliability, evidence verifiability, org isolation, logging / artifact / cost-record leakage, partner exit deletion, and sealing | `docs/v9/v9-rfc.md` §4 Security / Data Sovereignty Baseline; `docs/v9/v9-master-execution-plan.md` | The RFC now names each failure mode as an activation blocker, and the master plan points back to the security baseline. | High | No further change required for this review round. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 blocker list; master plan review boundary note | PASS |

## Review conclusion

Security / Data Sovereignty Review: PASS

This review is limited to documentation alignment and does not authorize V9 activation or implementation. The RFC now contains explicit, testable security and sovereignty controls for the next review stage.

## Closure evidence

- `docs/v9/v9-rfc.md`
- `docs/v9/v9-master-execution-plan.md`
- `docs/v9/v9-formal-review-round-1.md`
- `docs/v9/v9-activation-record.md`


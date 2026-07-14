# AgentHub V9 WP0 Activation Record

## Activation status

| Field | Value |
|---|---|
| WP | WP0 — Activation and Architecture Freeze |
| Activation Decision | APPROVED |
| WP0 Authorization | APPROVED |
| WP0 State | AUTHORIZED — BRANCH CREATED |
| V9 Activation | APPROVED — WP0 IN PROGRESS |
| V9 Implementation | NOT STARTED |
| develop/v9 | CREATED |
| Source Branch | `develop/v8` |
| Activation Baseline | `106dc71b68c3c8b28abe328f6cf25de46794f97b` |
| Scope Freeze | APPROVED |
| Implementation Before WP0 | NONE |
| Functional OpenSpec Before WP0 | NONE |
| Workspace State | GOVERNANCE DOC CHANGES ON `develop/v9` |
| Remote State | `origin` available |

## Activation evidence

### Baseline verification

The approved WP0 activation baseline is the exact `develop/v8` commit below:

```text
106dc71b68c3c8b28abe328f6cf25de46794f97b
```

Required verification sequence for the approved baseline:

```bash
git switch develop/v8
git status
git rev-parse HEAD
```

Expected result:

```text
106dc71b68c3c8b28abe328f6cf25de46794f97b
```

### Frozen document set

These documents are the frozen governance inputs for WP0:

- [`docs/v9/v9-rfc.md`](./v9-rfc.md)
- [`docs/v9/v9-master-execution-plan.md`](./v9-master-execution-plan.md)
- [`docs/v9/v9-activation-record.md`](./v9-activation-record.md)
- [`docs/v9/v9-risk-register.md`](./v9-risk-register.md)
- [`docs/v9/v9-activation-decision-review.md`](./v9-activation-decision-review.md)
- [`docs/v9/v9-formal-review-closeout.md`](./v9-formal-review-closeout.md)
- [`docs/v9/v9-master-plan-approval-review.md`](./v9-master-plan-approval-review.md)
- [`docs/v9/v9-scope-freeze-review.md`](./v9-scope-freeze-review.md)
- [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md)
- [`docs/v9/v9-implementation-ledger.md`](./v9-implementation-ledger.md)
- [`docs/v9/v9-validation-ledger.md`](./v9-validation-ledger.md)

## V8 reuse boundary

WP0 must freeze the reuse boundary for V8-shipped runtime surfaces and keep V9 from rebuilding them.

### Reuse only

- Task Runtime
- Approval Center
- Artifact Runtime
- Skill Runtime
- Industry Pack Runtime
- Federation base capabilities
- Cost base ledger
- Audit / Evidence base infrastructure

### Explicitly forbidden

- New Task Runtime
- New Approval Runtime
- New Artifact Runtime
- New V9 business runtime
- New partner directory runtime
- New supply-chain runtime
- New remote-execution runtime

## Validation baseline

WP0 must freeze the validation order for the V9 branch:

```text
pnpm sqlite:ensure:node
→ Node tests
→ pnpm electron:rebuild
→ build
→ Playwright
```

ABI risk remains controlled but open:

```text
better-sqlite3 Node / Electron ABI Drift
Status: OPEN — CONTROLLED
```

## WP0 scope

### Allowed

- Record the formal activation decision.
- Create `develop/v9` from the approved baseline commit.
- Establish the WP0 ledger set.
- Freeze the architecture and reuse boundaries.
- Freeze the validation and ABI sequence.
- Confirm the security and data sovereignty mapping.
- Authorize WP1 scope intake after WP0 closeout.

### Forbidden

- Implement WP1 features.
- Create WP2–WP7 functional OpenSpec.
- Change Task Runtime, Approval Center, or Artifact Runtime behavior.
- Submit V9 business runtime code.
- Start partner directory, capability directory, or remote execution work.
- Start WP1 implementation before WP0 closeout.

### Branch evidence

- `develop/v9` has been created from the approved baseline commit.
- `develop/v9` remains unpushed until the branch push step completes.

## WP0 exit criteria

WP0 can close only when all of the following are true:

- `develop/v9` has been created from the approved baseline commit.
- `develop/v9` has been pushed to `origin`.
- The workspace is clean on the V9 branch.
- The implementation ledger has been established.
- The validation ledger has been established.
- The architecture and V8 reuse boundaries are frozen.
- The security and data sovereignty requirements are mapped.
- The ABI validation sequence is frozen.
- No business runtime implementation has been added.
- No later work package OpenSpec has been created early.
- WP1 scope intake is explicitly authorized.

## WP1 authorization condition

WP1 scope intake may begin only after WP0 closeout confirms:

- Activation decision recorded.
- Branch created from the approved baseline.
- Governance ledgers in place.
- Validation baseline frozen.
- No unauthorized implementation leakage.

## Closure evidence

This record will be closed once the following evidence exists:

- `develop/v9` branch creation record.
- `develop/v9` push record.
- WP0 implementation ledger entries.
- WP0 validation ledger entries.
- Updated activation state showing WP0 complete.
- Explicit WP1 scope intake authorization.

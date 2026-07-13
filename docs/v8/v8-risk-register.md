# AgentHub V8 Risk Register

## Purpose

This register keeps the first V8 train honest about the main risks that can
break activation, POC, or the POC-to-alpha transition.

## Risk register

| Risk | Impact | Likelihood | Mitigation | Fallback | Owner |
|---|---|---|---|---|---|
| V7/V8 scope bleed | High | Medium | Keep `maintenance/v7.0.x` and `develop/v8` isolated and reviewed. | Revert the V8 change and move the item back to the V8 backlog. | Release / platform |
| Adapter regression | High | Medium | Keep provider changes behind explicit config and adapter tests. | Disable the new provider path and fall back to existing adapters. | Adapters |
| Artifact renderer breakage | High | Medium | Validate preview, export, and regression checks before merge. | Preserve the existing artifact renderer and disable the new type. | Artifacts |
| Orchestration handoff drift | High | Medium | Keep task-to-artifact contracts explicit and test the regression path. | Revert the handoff contract and keep the old completion path. | Orchestrator |
| UI refresh regression | Medium | Medium | Validate browser smoke and accessibility on the real shell. | Keep the current shell and remove the refresh layer. | Frontend |
| Validation debt growth | Medium | High | Track baseline validation and block WP1 on regressions. | Hold V8 feature work until the baseline is restored. | QA / release |
| Production audit drift | High | Low | Keep `pnpm audit --prod` green and track advisories separately. | Block release work only if runtime exposure appears. | Platform / security |
| Node / Electron SQLite ABI drift | High | Medium | Rebuild native modules before build gates when Electron or Node ABI changes. | Run `pnpm electron:rebuild` and keep build blocked until the native addon is aligned. | Desktop / build tooling |

## Governance rules

- V8 activation does not mean V8 implementation is free to bypass validation.
- Each risk must have a named owner and a fallback path.
- The register is updated when evidence changes, not when wishful planning changes.
- P0 and P1 risks override all lower-priority work.
- `better-sqlite3` ABI drift is open but controlled; it is not a release blocker for WP5 merge, but it must be hardened before Beta / RC by keeping `pnpm rebuild better-sqlite3` and `pnpm electron:rebuild` in the gate sequence or replacing the manual step with a deterministic script.

## Related docs

- [`docs/v8/v8-activation-record.md`](./v8-activation-record.md)
- [`docs/v8/v8-implementation-ledger.md`](./v8-implementation-ledger.md)
- [`docs/v8/v8-validation-ledger.md`](./v8-validation-ledger.md)
- [`docs/v8/v8-master-execution-plan.md`](./v8-master-execution-plan.md)

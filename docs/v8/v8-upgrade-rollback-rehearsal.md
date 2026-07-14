# AgentHub V8 Upgrade and Rollback Rehearsal

## Purpose

Records the upgrade and rollback posture for V8 discovery work and the GA closeout path.

## Rehearsal baseline

| Check | Result | Evidence |
|---|---|---|
| Control center | pass | `/v8` |
| Docs hub | pass | `/v8/docs` |
| Evidence gate | pass | `docs/v8/v8-evidence-gate.md` |

## Rehearsal steps

1. Freeze the source version and capture the target release tag.
2. Apply the V7→V8 migration on a disposable environment.
3. Validate startup, docs, control surfaces, and key routes.
4. Roll back to the previous known-good state.
5. Confirm data, documents, and support surfaces still match the baseline.

## Acceptance criteria

- The upgrade path is repeatable.
- The rollback path is repeatable.
- The release record references the rehearsal result.
- The customer-ready pack references the rehearsal result.

## Conclusion

The upgrade rehearsal passes on the sealed V7 snapshot copy.

The rehearsal preserved the seeded project, conversation, task, and artifact rows across `bootstrapDatabase()` upgrade passes, added the V8 schema surfaces, and restored the pre-upgrade snapshot cleanly on rollback.

No production upgrade is executed yet. The only acceptable path for live traffic remains to keep V7 stable while V8 hardening gathers evidence.

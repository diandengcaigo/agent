# AgentHub V9 RC Observation Record

## Purpose

Captures the RC observation baseline after the immutable annotated tag has been
published and peeled.

## Baseline

| Field | Value |
|---|---|
| Release line | V9 RC |
| RC tag | `v9.0.0-rc.1` |
| Tag object | `ba59209d5e276beeb9b2c5320c2df13f56728705` |
| Peeled commit | `4debf3dbde8aca44c082f1353bc803b823b9bd70` |
| Frozen source commit | `25d7cd36` |
| Observation state | IN PROGRESS |
| GA sign-off | NOT STARTED |
| GA tag | NONE |

## Observation summary

| Check | Result | Evidence |
|---|---|---|
| RC tag published | PASS | `git push origin develop/v9 v9.0.0-rc.1` |
| Remote peeled tag | PASS | `git ls-remote --tags origin` |
| Frozen source baseline retained | PASS | `docs/v9/v9-wp7-rc-release-manifest.md` |
| Package evidence sealed | PASS | `docs/v9/v9-wp7-rc-release-manifest.md` |
| RC / GA execution | RC OBSERVATION IN PROGRESS | Governance boundary preserved |
| GA sign-off | NOT STARTED | Observation only |

## Conclusion

RC Observation has started. The RC tag is published, the peeled commit resolves
cleanly, and the frozen source baseline remains unchanged. GA sign-off is still
blocked until the observation window completes.

## Related docs

- [`docs/v9/v9-wp7-rc-release-record.md`](./v9-wp7-rc-release-record.md)
- [`docs/v9/v9-wp7-rc-release-manifest.md`](./v9-wp7-rc-release-manifest.md)

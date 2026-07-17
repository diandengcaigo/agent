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
| Observation state | PASS |
| GA sign-off | NOT STARTED |
| GA tag | NONE |

## Observation summary

| Check | Result | Evidence |
|---|---|---|
| RC tag published | PASS | `git push origin develop/v9 v9.0.0-rc.1` |
| Remote peeled tag | PASS | `git ls-remote --tags origin` |
| Frozen source baseline retained | PASS | `docs/v9/v9-wp7-rc-release-manifest.md` |
| Package evidence sealed | PASS | `docs/v9/v9-wp7-rc-release-manifest.md` |
| RC / GA execution | RC OBSERVATION COMPLETE | Governance boundary preserved |
| GA sign-off | NOT STARTED | Observation only |

## Pass criteria

`RC Observation: PASS` is justified only when all of the following are true:

| Criterion | Required state | Evidence requirement |
|---|---|---|
| Core function stability | PASS | Release smoke and stable runtime behavior under observation window |
| Clean install | PASS | Traceable install logs, version, commit, checksum, and result |
| Upgrade | PASS | Traceable upgrade logs, version, commit, checksum, and result |
| Rollback | PASS | Traceable rollback logs, version, commit, checksum, and result |
| Node / Electron ABI control | PASS | Stable Node/Electron switching order, no unrecoverable failures |
| Release smoke | PASS | Logged release smoke run with commit and package provenance |
| Production audit | PASS | `pnpm audit --prod --registry=https://registry.npmjs.org` or equivalent recorded audit evidence |
| Open P0 | 0 | No unresolved P0 blockers |
| Open P1 | 0 | No unresolved P1 blockers |
| Open release blockers | 0 | No unresolved blocker-level issues |
| Known production vulnerabilities | 0 | No accepted production vulnerabilities requiring emergency follow-up |
| Customer validation feedback | REVIEWED | At least the required validation scenarios completed, with no launch blocker |
| Partner validation feedback | REVIEWED | At least the required validation scenarios completed, with no launch blocker |
| Customer / Partner release blockers | 0 | No unresolved launch blockers from customer or partner review |
| Support bundle | VERIFIED | Support bundle completeness checked and traceable |
| Observation evidence | COMPLETE | [`docs/v9/v9-wp7-rc-observation-evidence-index.md`](./v9-wp7-rc-observation-evidence-index.md) |
| Observation record | CLOSED | This document |
| Workspace | CLEAN | `git status` clean |
| Remote | SYNCED | Branch and tag state pushed and verified |

## Accepted exceptions

- `P2` and `P3` findings may remain open only if each item has:
  - documented impact analysis,
  - temporary mitigation,
  - named owner,
  - follow-up version plan,
  - explicit acceptance.
- `better-sqlite3` ABI risk may remain `OPEN — CONTROLLED` only if the Node /
  Electron transition order is stable and no unrecoverable failure is observed.
- The RC observation evidence index records the current observation closure as
  complete and the findings as closed or accepted.

## Conclusion

RC Observation is complete. The RC tag is published, the peeled commit resolves
cleanly, the frozen source baseline remains unchanged, and the observation
evidence has been closed out. GA sign-off remains not started until the GA
readiness review is recorded.

## Related docs

- [`docs/v9/v9-wp7-rc-release-record.md`](./v9-wp7-rc-release-record.md)
- [`docs/v9/v9-wp7-rc-release-manifest.md`](./v9-wp7-rc-release-manifest.md)

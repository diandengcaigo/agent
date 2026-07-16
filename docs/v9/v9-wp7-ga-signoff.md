# AgentHub V9 WP7 GA Sign-off

## Sign-off status

| Field | Value |
|---|---|
| Sign-off ID | WP7-GSO-001 |
| Work Package | WP7 — RC / GA Hardening |
| OpenSpec Change | `add-v9-rc-ga-hardening` |
| Sign-off State | APPROVED |
| GA Readiness Review | APPROVED |
| RC Observation | PASS |
| GA Source Commit | `25d7cd36` |
| Version | `9.0.0` |
| GA Tag | `v9.0.0` |
| GA Release Execution | COMPLETE |

## Frozen release inputs

| Input | Value |
|---|---|
| Package naming | `AgentHub Setup 9.0.0.exe` |
| Manifest contents | Version, source commit, build environment, file size, SHA-256, test results, install / upgrade / rollback results, support bundle checksum, known risks, accepted skips, and release date |
| Checksums | [`docs/v9/v9-wp7-ga-release-manifest.md`](./v9-wp7-ga-release-manifest.md) |
| Known limitations | `better-sqlite3` ABI risk remains `OPEN — CONTROLLED` and is accepted as non-blocking |
| Accepted non-blocking risks | ABI control remains accepted as controlled, and customer / partner feedback is represented by approved proxy review |
| Rollback position | Revert to the frozen RC / pre-GA baseline if the GA smoke or packaging gate fails |
| Support ownership | Release Owner and Support Owner, as defined in the WP7 release-control lane |
| Release ownership | Release Owner |

## Sign-off criteria

| Check | Result | Evidence |
|---|---|---|
| GA Readiness Review | APPROVED | [`docs/v9/v9-wp7-ga-readiness-review.md`](./v9-wp7-ga-readiness-review.md) |
| RC Observation | PASS | [`docs/v9/v9-wp7-rc-observation-record.md`](./v9-wp7-rc-observation-record.md) |
| Observation Evidence | COMPLETE | [`docs/v9/v9-wp7-rc-observation-evidence-index.md`](./v9-wp7-rc-observation-evidence-index.md) |
| Support Bundle | VERIFIED | [`docs/v9/v9-wp7-support-bundle-verification.md`](./v9-wp7-support-bundle-verification.md) |
| GA Release Manifest | COMPLETE | [`docs/v9/v9-wp7-ga-release-manifest.md`](./v9-wp7-ga-release-manifest.md) |
| Production Audit | PASS | `corepack pnpm audit --prod --registry=https://registry.npmjs.org` |
| Customer Validation | PASS / APPROVED PROXY | [`docs/v9/v9-wp7-customer-partner-validation.md`](./v9-wp7-customer-partner-validation.md) |
| Partner Validation | PASS / APPROVED PROXY | [`docs/v9/v9-wp7-customer-partner-validation.md`](./v9-wp7-customer-partner-validation.md) |
| Installer Evidence | COMPLETE | [`docs/v9/v9-wp7-ga-release-manifest.md`](./v9-wp7-ga-release-manifest.md) |
| Upgrade / Rollback | PASS | [`docs/v9/v9-wp7-ga-release-manifest.md`](./v9-wp7-ga-release-manifest.md) |
| Workspace | CLEAN | `git status --short --branch` |

## Decision

`GA Sign-off: APPROVED`

`GA Release Execution: COMPLETE`

`GA Tag: v9.0.0`

## Conclusion

The GA release inputs are frozen from the approved GA source commit. The GA
package is sealed, the immutable annotated tag has been published, and the
release-control lane is ready for post-tag closeout.

## Related docs

- [`docs/v9/v9-wp7-ga-readiness-review.md`](./v9-wp7-ga-readiness-review.md)
- [`docs/v9/v9-wp7-rc-observation-record.md`](./v9-wp7-rc-observation-record.md)
- [`docs/v9/v9-wp7-support-bundle-verification.md`](./v9-wp7-support-bundle-verification.md)

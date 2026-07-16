# AgentHub V9 RC Release Record

## Release metadata

| Field | Value |
|---|---|
| Release line | V9 RC |
| Release state | READY FOR TAGGING |
| Control surface | `develop/v9` |
| Frozen source commit | `25d7cd36` |
| RC tag target | `v9.0.0-rc.1` |
| RC readiness review | APPROVED |
| RC activation / release preparation | IN PROGRESS |
| RC / GA execution | NOT STARTED |
| Observation | NOT STARTED |
| GA sign-off | NOT STARTED |
| GA tag | NONE |

## State machine

| State | Meaning | Allowed next state |
|---|---|---|
| draft | Release evidence is being assembled and sealed. | ready-for-tag |
| ready-for-tag | Package, manifest, and install evidence are complete. | tagged |
| tagged | Immutable RC tag exists and has been peeled. | observation |
| observation | RC tag is live and release observation is active. | ga-signoff |
| ga-signoff | GA evidence is ready for the final immutable tag. | final |
| final | GA tag is published and the release record is sealed. | none |

## Release summary

The RC source was frozen from `develop/v9` at commit `25d7cd36`. The release
package was built with `corepack pnpm electron:build`, and the installer,
blockmap, update manifest, debug metadata, and unpacked application binary were
all checksummed and recorded in the manifest.

Clean install, upgrade install, and rollback evidence were captured on disposable
paths. Clean install and upgrade install resolved to the same application binary
hash as the frozen RC package. Rollback restored the prior baseline binary.

The release record is intentionally still pre-tag. RC tag creation, peeled tag
verification, and RC Observation remain blocked until the immutable annotated
tag is created.

## Verification summary

| Check | Status | Evidence |
|---|---|---|
| Frozen source baseline | pass | `git rev-parse --short=8 HEAD` => `25d7cd36` |
| Installer build | pass | `corepack pnpm electron:build` |
| Release manifest and checksums | pass | [`docs/v9/v9-wp7-rc-release-manifest.md`](./v9-wp7-rc-release-manifest.md) |
| Clean install smoke | pass | SHA256 evidence in manifest |
| Upgrade smoke | pass | SHA256 evidence in manifest |
| Rollback smoke | pass | SHA256 evidence in manifest |
| Package evidence | pass | Build output and checksum ledger |
| Release record | ready for tag | This document |
| RC tag | none | Not created yet |
| Observation | not started | Blocked until tag publication |

## Package evidence

| Artifact | Status | SHA256 |
|---|---|---|
| `release/AgentHub Setup 4.0.0.exe` | sealed | `BBE2BA8C856EDA774FE8A7DC77EFBEE6CD1195CE246BE52A7B9D2F7F1038A1F4` |
| `release/AgentHub Setup 4.0.0.exe.blockmap` | sealed | `9F298DEC7DE6F3E9DA8467B2E821A2B073A4BA83AC599F3F468D7C45D0074587` |
| `release/latest.yml` | sealed | `6150E18E117683285B85BD535FEEF5E0798BEFED4A2DE7526462A9A12F8D079F` |
| `release/builder-debug.yml` | sealed | `7DFC25CDA5217B6921120E8BD8BE637C3BBC16A79234EF30F8026DC387170088` |
| `release/win-unpacked/AgentHub.exe` | sealed | `734CD527603ADB886E5C668322CCD5695ED08D6170DBDD3675FFD241A5959B4B` |

## Install evidence

| Scenario | Status | Evidence |
|---|---|---|
| Clean install | pass | Installed binary hash matches `release/win-unpacked/AgentHub.exe` |
| Upgrade install | pass | Installed binary hash matches `release/win-unpacked/AgentHub.exe` |
| Rollback install | pass | Installed binary hash differs from the RC package and matches the prior baseline |

## Open items

- Create the immutable annotated tag `v9.0.0-rc.1`.
- Verify the peeled tag resolves to the frozen RC release commit.
- Start RC Observation only after the tag is published.

## Related docs

- [`docs/v9/v9-wp7-rc-release-manifest.md`](./v9-wp7-rc-release-manifest.md)
- [`docs/v9/v9-wp7-validation.md`](./v9-wp7-validation.md)
- [`docs/v9/v9-wp7-closeout.md`](./v9-wp7-closeout.md)

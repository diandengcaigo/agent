# AgentHub V9 GA Release Record

## Release metadata

| Field | Value |
|---|---|
| Release line | V9 GA |
| Release state | RELEASED |
| Control surface | `develop/v9` |
| Frozen source commit | `25d7cd36` |
| GA tag | `v9.0.0` |
| Tag object | `1e97543542cec35bc960cb1b6b6ce5c40d594be6` |
| Peeled commit | `9bfc1dcccbab9e26e80ce9cc4342a375142e2f1b` |
| GA readiness review | APPROVED |
| GA sign-off | APPROVED |
| GA release packaging | COMPLETE |
| GA release execution | COMPLETE |
| Observation | PASS |
| Workspace | CLEAN |
| Remote | SYNCED |

## Release summary

The GA package was sealed from the frozen V9 release-control baseline. The
installer, blockmap, update manifest, build metadata, and unpacked application
binary were checksummed and recorded in the GA release manifest.

Clean install and upgrade / repair evidence were captured from the freshly
built `9.0.0` installer. The rollback baseline was verified from the sealed
`4.0.0` installer payload, which resolves to the prior baseline binary.

The immutable annotated tag `v9.0.0` now resolves to the frozen GA release
commit. No new runtime, payment, settlement, invoice, or tax behavior was
introduced. The `better-sqlite3` ABI risk remains `OPEN — CONTROLLED` and was
accepted as non-blocking in the GA sign-off.

## Verification summary

| Check | Status | Evidence |
|---|---|---|
| Frozen source baseline | pass | `25d7cd36` |
| GA package build | pass | `corepack pnpm electron:build` |
| GA manifest and checksums | pass | [`docs/v9/v9-wp7-ga-release-manifest.md`](./v9-wp7-ga-release-manifest.md) |
| Clean install smoke | pass | GA manifest install evidence |
| Upgrade / repair smoke | pass | GA manifest install evidence |
| Rollback baseline | pass | GA manifest rollback evidence |
| Support bundle | verified | [`docs/v9/v9-wp7-support-bundle-verification.md`](./v9-wp7-support-bundle-verification.md) |
| GA tag | present | `v9.0.0` |
| Peeled commit | pass | `9bfc1dcccbab9e26e80ce9cc4342a375142e2f1b` |
| Workspace | clean | `git status --short --branch` |
| Remote | synced | Branch and tag pushed and verified |

## Package evidence

| Artifact | Status | SHA256 |
|---|---|---|
| `release/AgentHub Setup 9.0.0.exe` | sealed | `C952925ADDC12D7803FE8B1BF814F6D46A0D094481D990A16C0C0981F8A10948` |
| `release/AgentHub Setup 9.0.0.exe.blockmap` | sealed | `EFC05E19E81C7B6663E04204C9006560A7E77E169D20067BC2856C94AC332305` |
| `release/latest.yml` | sealed | `26AE12A18A5C85D84175460CD8F4FD414FA344EAC40DB04E17482952A05C85FE` |
| `release/builder-debug.yml` | sealed | `5AC757E801A246035361FD25E5BCC6C79310D4D25506DC343F8D42484D9EC08C` |
| `release/win-unpacked/AgentHub.exe` | sealed | `8F561F647F6846ED77FE416DD132B4C1A41AD6061DBED55C4466A053273036D6` |

## Install evidence

| Scenario | Status | Evidence |
|---|---|---|
| Clean install | pass | `C:\Users\luo13\AppData\Local\Temp\agenthub-ga-clean-900\AgentHub.exe` |
| Upgrade / repair | pass | Same install path as clean install; binary hash remained unchanged |
| Rollback baseline | pass | `C:\Users\luo13\AppData\Local\Temp\ga-400-inner\AgentHub.exe` |

## Related docs

- [`docs/v9/v9-wp7-ga-signoff.md`](./v9-wp7-ga-signoff.md)
- [`docs/v9/v9-wp7-ga-release-manifest.md`](./v9-wp7-ga-release-manifest.md)
- [`docs/v9/v9-wp7-closeout.md`](./v9-wp7-closeout.md)
- [`docs/v9/v9-wp7-support-bundle-verification.md`](./v9-wp7-support-bundle-verification.md)

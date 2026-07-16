# AgentHub V9 RC Support Bundle Verification

## Purpose

Verifies that the RC observation support bundle is complete, traceable, and
decompressible.

## Bundle metadata

| Field | Value |
|---|---|
| Bundle type | RC observation support evidence bundle |
| Bundle path | `C:\Users\luo13\AppData\Local\Temp\agenthub-v9-support-bundle\agenthub-v9-support-bundle.zip` |
| SHA-256 | `0C708CB91787024161243BE32D43F2F1E4D27EFA039343331A402844C7581548` |
| Expanded file count | 10 |
| Verification owner | Codex |
| Verification date | 2026-07-16 |

## Bundle contents

| Required item | Status | Evidence |
|---|---|---|
| Running logs | PASS | `bundle-index.md` command log |
| Version and commit info | PASS | `docs/v9/v9-wp7-rc-release-record.md`, `docs/v9/v9-wp7-rc-release-manifest.md` |
| Environment and dependency info | PASS | `docs/v9/v9-wp7-validation.md`, `docs/v9/v9-wp7-rc-observation-record.md` |
| Configuration templates | PASS | RC release / observation records and release manifest docs |
| Audit export | PASS | `corepack pnpm audit --prod --registry=https://registry.npmjs.org` entry in bundle log |
| Known limits | PASS | RC observation records and validation docs |
| Install / upgrade / rollback notes | PASS | `docs/v9/v9-wp7-rc-release-manifest.md`, `docs/v9/v9-wp7-rc-release-record.md` |
| Troubleshooting notes | PASS | `bundle-index.md` and RC validation records |
| Sensitive info redacted | PASS | No secrets are included in the bundle archive |
| Archive decompress | PASS | `Expand-Archive` completed successfully |
| SHA-256 recorded | PASS | This document and the bundle hash above |

## Verification evidence

- Bundle archive was created at the path above.
- Bundle archive SHA-256 was recorded.
- Archive decompression succeeded and produced 10 files.
- The bundle contains only sealed RC evidence and the bundle index.

## Conclusion

`Support bundle: VERIFIED`


# AgentHub V6.0 GA Release Record

## Release metadata

| Field | Value |
|---|---|
| Release | V6.0 GA |
| Status | draft |
| Control surface | `/v6` |
| Docs hub | `/v6/docs` |

## Verification summary

| Check | Status | Evidence |
|---|---|---|
| Lint | pass | `pnpm lint` |
| Typecheck | pass | `pnpm typecheck` |
| Main V6 page | pass | `/v6` |
| Planned routes exposed | pass | `/v6/governance`, `/v6/gitops`, `/v6/marketplace` |
| Customer-ready pack | pass | `docs/v6/v6-customer-ready-pack.md` |

## Open items

- Installer / container / Helm packaging
- Upgrade guide finalization
- Security guide completion
- Onboarding kit completion

## Sign-off notes

GA sign-off requires the worktree to be clean and the release gates to stay green.
This record should be updated only after the release is actually sealed.

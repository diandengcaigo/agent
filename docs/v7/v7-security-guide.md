# AgentHub V7 Security Guide

## Principles

- Keep V7 default-off.
- Make the trust boundary visible in the UI.
- Keep auditability and rollback available for all state-changing actions.

## Control areas

| Area | Expectation |
|---|---|
| Feature flags | Explicit environment variables only |
| Identity | Trust domains and workload identity are visible and revocable |
| Marketplace | Signed artifacts and SBOMs only |
| Billing | Usage and settlement evidence are retained |
| Sovereignty | Residency and deletion policies are documented |

## Review checklist

1. Confirm no V7 capability is silently enabled.
2. Confirm planned pages do not expose privileged actions.
3. Confirm security and ops docs are linked from the docs hub.

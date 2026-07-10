# AgentHub V6 Security Guide

## Scope

V6 security guidance for feature-flagged surfaces and planned capabilities.

## Principles

- Keep V6 features default-off.
- Expose only the routes and pages that are meant to be visible.
- Treat planned capability pages as documentation, not proof of completion.
- Keep auditability on by default for state-changing operations.

## Controls

| Control | Expectation |
|---|---|
| Feature flags | Explicit environment variables; no silent enablement |
| Audit trail | User-visible changes must be traceable |
| Secrets | Never commit operational secrets into docs or examples |
| Permissions | Planned surfaces should not widen runtime access by default |

## Review items

1. Confirm no V6 feature flag enables by accident in production configs.
2. Confirm the planned pages do not expose privileged actions.
3. Confirm release artifacts and rollout instructions are documented.

## Related material

- [`docs/security/agent-permission-isolation.md`](../security/agent-permission-isolation.md)
- [`docs/v6/v6-customer-ready-pack.md`](./v6-customer-ready-pack.md)

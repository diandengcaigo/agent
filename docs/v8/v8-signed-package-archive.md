# AgentHub V8 Signed Package Archive

## Purpose

Defines the final archive step that seals the GA bundle after final sign-off.

## Archive inputs

| Item | Status | Notes |
|---|---|---|
| Release record | signoff-pending | Must be ready for final approval. |
| Customer-ready pack | ready | Must contain the sealed delivery path. |
| GA closeout plan | ready | Must confirm release, partner, support, and recovery readiness. |
| Final sign-off | pending | Must be approved by all required roles. |
| Release tag | planned | Must be created as `v8.0.0`. |

## Archive steps

1. Confirm the release record has moved to `signed`.
2. Create and push the `v8.0.0` tag.
3. Build the signed package archive from the tagged source.
4. Attach the archive checksum, SBOM, and support bundle index.
5. Publish the archive link in the release record and customer-ready pack.

## Archive outputs

- Signed package archive
- Archive checksum and provenance
- Tag reference `v8.0.0`
- Customer delivery link

## Acceptance criteria

- The archive is generated from a tagged source.
- The archive is linked from the release record.
- The archive is linked from the customer-ready pack.
- The archive is referenced by the closeout plan.

## Related docs

- [`docs/v8/v8-release-record.md`](./v8-release-record.md)
- [`docs/v8/v8-customer-ready-pack.md`](./v8-customer-ready-pack.md)
- [`docs/v8/v8-ga-closeout-plan.md`](./v8-ga-closeout-plan.md)

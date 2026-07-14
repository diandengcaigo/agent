# AgentHub V8 Signed Package Archive

## Purpose

Defines the final archive step that seals the GA bundle after final sign-off.

## Archive inputs

| Item | Status | Notes |
|---|---|---|
| Release record | final | Final approval is sealed. |
| Customer-ready pack | ready | Must contain the sealed delivery path. |
| GA closeout plan | ready | Must confirm release, partner, support, and recovery readiness. |
| Final sign-off | sealed | All required roles have signed. |
| Release tag | pending | Created as `v8.0.0` after the final sign-off commit is locked. |

## Archive steps

1. Confirm the release record is final.
2. Confirm the `v8.0.0` tag exists on the sealed source.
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

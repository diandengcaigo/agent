# AgentHub V8 GA Tag

## Purpose

Records the final release tag that anchors the signed GA archive.

## Tag rules

| Rule | Requirement |
|---|---|
| Tag name | `v8.0.0` |
| Source | The signed release commit only. |
| Visibility | Public reference for customer delivery. |
| Mutability | Immutable after push. |

## Tag checklist

1. Final sign-off is approved.
2. Release record is `signed`.
3. Signed package archive is generated.
4. Customer-ready pack references the archive.
5. Closeout plan references the archive and tag.
6. The tag is treated as the immutable GA anchor.

## Related docs

- [`docs/v8/v8-release-record.md`](./v8-release-record.md)
- [`docs/v8/v8-signed-package-archive.md`](./v8-signed-package-archive.md)
- [`docs/v8/v8-customer-ready-pack.md`](./v8-customer-ready-pack.md)

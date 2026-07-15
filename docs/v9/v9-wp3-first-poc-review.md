# AgentHub V9 WP3 First POC Review

## Review header

| Field | Value |
|---|---|
| Review ID | WP3-POC-001 |
| Work Package | WP3 - Federated Execution and Evidence Exchange |
| Scope | Approved invocation write path, cancellation, binding checks, artifact return, evidence verification, and org isolation |
| OpenSpec Change | `add-federated-execution-evidence-exchange` |
| Branch | `feature/v9-wp3-execution-evidence` |
| Branch Head | `c77281e1` |
| First POC | PASS |
| WP3 Implementation | IN PROGRESS |
| WP4 | NOT AUTHORIZED |

## Verified scenario

The first POC proves the governed cross-organization execution path is not just
a read-only projection. It now accepts approved invocations, rejects invalid
invocations, binds caller and provider organizations, binds capability id and
version, reuses the existing task runtime dispatch path, and returns artifact
and evidence references through the existing execution surfaces.

### Implemented surfaces

- `src/server/v9/federated-execution/federated-execution-command-service.ts`
- `src/app/api/v9/executions/route.ts`
- `src/app/api/v9/executions/[id]/cancel/route.ts`
- `src/app/api/v9/federated-execution/[id]/cancel/route.ts`
- `src/app/api/v9/federated-execution/route.ts`
- `e2e/v9-federated-execution.spec.ts`

### Verified behavior

- Approved invocation creates a dispatch record through the existing task runtime queue.
- Unapproved invocation is rejected.
- Caller organization and provider organization must match the approval binding.
- Capability id and version must match the approved request.
- Approval policy, input classification, credential boundary, evidence requirements, and revocation state are checked.
- Cancellation is exposed through the `/cancel` route.
- The Playwright main path verifies the gated UI, org-scoped projection, artifact references, and evidence references.
- Typecheck, production build, and targeted Vitest coverage pass after the first POC slice.

## Validation evidence

- `corepack pnpm vitest run src/app/api/v9/executions/route.test.ts src/app/api/v9/executions/cancel-route.test.ts`
- `corepack pnpm typecheck`
- `corepack pnpm build`
- `corepack pnpm playwright test e2e/v9-federated-execution.spec.ts --project=chromium`

## Remaining boundary

This first POC still does not implement:

- WP4 metering, budget, or cost attribution;
- settlement drafting;
- any new Task, Approval, or Artifact runtime;
- unrestricted autonomous cross-organization execution.

## Closeout status

| Field | Value |
|---|---|
| First POC Closeout | COMPLETE |
| Current Working State | Implementation continues toward the next authorized WP3 follow-up |
| Next Gate | WP3 Beta follow-up, if and when authorized |


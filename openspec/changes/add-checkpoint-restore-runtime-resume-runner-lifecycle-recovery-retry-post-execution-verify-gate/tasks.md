# Tasks

- [x] Add retry post-execution verification schema and graph projection fields.
- [x] Add read-only service that verifies retry execution event, outbox, payload, retry run row, lineage, projection, and forbidden actions.
- [x] Add dedicated and catch-all GET API routes.
- [x] Surface recovery retry post-execution verification metrics, badge, and detail line on `/agentops/graphs`.
- [x] Add service and API tests proving ready verification and no event/outbox mutation during verification.
- [x] Update KaiWu roadmap with completed gate and next recommended gate.
- [x] Run `openspec validate add-checkpoint-restore-runtime-resume-runner-lifecycle-recovery-retry-post-execution-verify-gate --strict`.

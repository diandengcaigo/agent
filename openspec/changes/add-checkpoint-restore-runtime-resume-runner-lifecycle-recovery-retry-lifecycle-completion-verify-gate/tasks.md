# Tasks

- [x] Add retry lifecycle completion verification schema and graph projection fields.
- [x] Add read-only service that verifies retry post-execution readiness, retry run terminal state, finishedAt, output/error evidence, and forbidden actions.
- [x] Add dedicated and catch-all GET API routes.
- [x] Surface recovery retry lifecycle completion metrics, badge, and detail line on `/agentops/graphs`.
- [x] Add service and API tests proving ready verification and no event/outbox mutation during verification.
- [x] Update KaiWu roadmap with completed gate and next recommended gate.
- [x] Run `openspec validate add-checkpoint-restore-runtime-resume-runner-lifecycle-recovery-retry-lifecycle-completion-verify-gate --strict`.

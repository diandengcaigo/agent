- [x] 1. Add OpenSpec delta specs for Orchestrator task contracts and `write_artifact.outputKey`.
- [x] 2. Update numbered Orchestrator and tools specs with the same contract.
- [x] 3. Extend shared dispatch plan types and `plan_tasks` schema.
- [x] 4. Implement plan compilation and validation for `inputs` and `expectedOutputs`.
- [x] 5. Add `outputKey` support to `write_artifact` and collect output-key artifact mappings.
- [x] 6. Inject handoff contract blocks into child prompts and enforce required inputs/outputs.
- [x] 7. Update the dispatch plan card to display inputs, outputs, and acceptance criteria.
- [x] 8. Add focused regression tests and run validation.

Validation note: focused `dispatch-plan` tests, `pnpm typecheck`, `pnpm lint`, and full `pnpm test` pass. 2026-06-26 focused regression rerun: `pnpm exec vitest run src/server/dispatch-plan.test.ts src/server/agent-runner-handoff.test.ts` passed 2 files / 43 tests. `dispatch-run-evidence.test.ts` is not present in the current tree; `agent-runner-handoff.test.ts` covers handoff evidence gates and dispatch-result behavior.

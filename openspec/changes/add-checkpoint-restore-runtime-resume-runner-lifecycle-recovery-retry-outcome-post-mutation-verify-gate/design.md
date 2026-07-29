# Design

- Reuse the existing retry outcome dry-run and mutation adapter evidence chain.
- Add a dedicated GET-only service and replay route branch.
- Surface the gate in `/agentops/graphs` using the current projection model.
- Keep the gate read-only: no retry execution, no queue mutation, no lease mutation, and no LangGraph call.


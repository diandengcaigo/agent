## ADDED Requirements

### Requirement: Global Nuwa draft reviews SHALL have a management surface

AgentHub MUST expose a global management surface for manual Nuwa draft reviews so operators can inspect requested, resolved, and executed review evidence outside the `/agents/new` wizard state.

#### Scenario: Operator lists global draft reviews
- **WHEN** an operator opens `/agents/reviews`
- **THEN** the page lists recent global draft reviews from `GET /api/agents/draft/reviews`
- **AND** each review shows candidate identity, requested capability, role boundary, tool scope, fit score, approval status, approval version, and execution evidence when present.

#### Scenario: Operator resolves a requested global review
- **WHEN** a global draft review is `REQUESTED`
- **THEN** the management surface provides approve and reject actions
- **AND** those actions call the existing resolve endpoint with the current approval version.

#### Scenario: Management surface stays outside runtime execution
- **WHEN** the operator views or resolves reviews from `/agents/reviews`
- **THEN** the surface MUST NOT create agents, assign project tasks, enqueue runs, dispatch runners, or invoke graph execution.

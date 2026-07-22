# Design

## Boundary

The first Graph Runtime Gate slice is a projection. It visualizes project task DAGs and gate state using existing AgentHub facts. The graph is reconstructable and has no write path.

## Reuse

- `project_tasks` and `project_task_dependencies` supply executor nodes and dependency edges.
- `project_approvals` supplies human-gate nodes.
- `project_checkpoints` supplies checkpoint nodes.
- Existing roadmap contracts supply graph DTO validation.
- LangGraph remains a design reference only for state/nodes/edges/checkpoint vocabulary.

## Projection Rules

- One graph draft is derived per recent project with visible tasks, approvals, or checkpoints.
- Planner and tool-router nodes are synthetic system nodes.
- Task nodes are executor nodes.
- Approval rows become human-gate nodes.
- Checkpoint rows become checkpoint nodes.
- Dependency rows become executor-to-executor edges.
- No node handler is invoked by this slice.

## UI

`/agentops/graphs` shows graph run drafts with summary metrics, node lists, edge lists, blocked reasons, and next actions. It intentionally uses dense operator UI instead of a freeform canvas until the DTO and gate semantics are stable.

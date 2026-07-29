# Add Project Agent Gap Proposal Gate

## Why

P3 in the KaiWu roadmap already says Nuwa should explain capability gaps and generate bounded candidate agents instead of auto-creating runtime actors. AgentHub currently shows one generic draft suggestion in the project capability index, but it cannot explain which queued work lacks coverage or let the operator generate a reviewed draft proposal from that gap.

## What Changes

- Add a project-scoped queue-gap service that compares ready work against the current agent library.
- Add `GET /api/projects/[id]/agent-gaps` to list bounded Nuwa draft candidates for uncovered work.
- Add `POST /api/projects/[id]/agent-gaps/proposals` to generate a reviewed draft proposal without persisting or executing an agent.
- Extend `/projects/[projectId]/capabilities` with a Nuwa Queue Gaps panel.
- Keep the capability index and draft generation path read-first and default-off from runtime execution.

## Out Of Scope

- Auto-creating agents.
- Queue assignment or runtime execution.
- Approval writes, review workflows, or fit-score persistence.
- Tool generation, remote runners, or graph runtime expansion.

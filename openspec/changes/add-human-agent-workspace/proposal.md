# Change: Add Human-Agent Workspace

## Problem

Projects, tasks, approvals, artifacts, and recovery already exist in AgentHub, but the operator experience is still split across separate surfaces.
WP7 needs a single workspace that composes the existing project runtime into one coherent view without creating a parallel execution system.

## Goal

Build a unified human-agent workspace that brings project context, task execution, approval queues, artifacts, recovery state, and timeline evidence into one page with org isolation and replay-safe read paths.

## Target stage

Alpha. This target is inferred from the V8 execution sequence and remains provisional until Alpha planning is explicitly frozen.

## Primary dependencies

- existing project and task runtime
- existing Approval Center
- existing Artifact preview / diff / review
- existing recovery and replay services
- existing Audit Log
- existing organization / RBAC isolation

## Supporting changes

- `ui-refresh-react-bits`
- `enhance-ppt-design-dsl`

## First POC scope

- Open a workspace for a selected project or workspace context.
- Show Goal / Project / Task context in one place.
- Show human owner and agent assignee information.
- Surface pending approvals and review state.
- Show artifacts, versions, and review status.
- Surface failed tasks, recovery points, retry, and rollback entry points.
- Render a unified timeline with audit evidence.
- Enforce organization and permission boundaries.
- Keep feature flags default-off.

## First POC scenario

Project workspace with task execution, approval, artifact review, and recovery visibility.

## Explicitly out of scope for First POC

- Full UI redesign.
- New task execution engine.
- New approval runtime.
- New artifact storage system.
- Real-time multi-user coediting.
- Voice or video collaboration.
- Cross-organization shared workspace.
- Automatic approval of high-risk operations.
- Full mobile parity.
- Full Alpha permission matrix.

## Beta follow-up

Beta work may add the above capabilities, but it must remain separate and unimplemented in the First POC tasks.

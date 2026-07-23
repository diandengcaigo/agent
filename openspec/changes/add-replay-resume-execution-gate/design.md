# Replay Resume Execution Gate Design

## First Principles

Real checkpoint resume is a state mutation. Before mutating state, the system needs a gate that can answer four questions from durable evidence:

- Which project and checkpoint would be affected?
- Which approved resume approval authorizes the attempt?
- Which dry-run and replay candidate are the evidence base?
- Which runtime actions are still forbidden?

This slice answers those questions without performing the mutation.

## Data Boundary

Reuse `project_approvals` records with `request.kind = "checkpoint_replay_resume_approval"`.

The gate is ready only when the selected resume approval status is `APPROVED`. A `REQUESTED`, rejected, expired, cancelled, executed, or missing approval produces a blocked/none projection.

## API

`GET /api/agentops/graphs/replay/resume-executions?projectId=...&approvalId=...`

Returns `{ gate }` where `gate.executionPolicy = "approved_resume_gate_no_runner_execution"`.

## Runtime Boundary

Allowed actions are limited to operator review of a prepared resume gate. This slice does not call checkpoint restore, AgentRunner dispatch, LangGraph, node retry, lease release, queue mutation, task mutation, recovery decision write, or remote runner execution.

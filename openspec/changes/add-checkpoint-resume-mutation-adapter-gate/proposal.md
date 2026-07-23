# Proposal: Checkpoint Resume Mutation Adapter Gate

## Why

The checkpoint resume chain now reaches a ready execution dry-run, but the real mutation adapter is still absent. AgentHub needs a narrow adapter that can durably record an approved checkpoint resume without restoring checkpoint state or dispatching runners.

## What Changes

- Add a checkpoint resume mutation result contract.
- Add a service entry point that executes only a ready dry-run by writing the recovery decision, marking the resume approval executed, and appending audit evidence.
- Add a POST API route for the gated adapter.
- Project the adapter result into the graph page and update the roadmap.

## Non-Goals

- No LangGraph execution adapter.
- No AgentRunner dispatch replacement.
- No checkpoint state restoration.
- No node retry, queue mutation, lease release, remote runner, or desktop automation.

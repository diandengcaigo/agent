# Proposal: Checkpoint Resume Post-Mutation Verify Gate

## Why

The mutation adapter can now record approved checkpoint resume intent, but AgentHub still needs a read-only verification gate before any checkpoint restore or runtime resume is considered.

## What Changes

- Add a post-mutation verification contract.
- Add a service that verifies recovery decision, approval execution, audit event, outbox, and graph projection consistency.
- Add a GET API route and graph page projection.
- Update the roadmap with the completed verify gate and the next safe runtime slice.

## Non-Goals

- No checkpoint restore.
- No runner dispatch or retry.
- No LangGraph adapter call.
- No repair writes when verification fails.

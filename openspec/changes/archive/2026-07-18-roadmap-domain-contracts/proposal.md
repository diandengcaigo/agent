# Change: Roadmap Domain Contracts

## Problem

The AgentHub optimization roadmap now defines P0-P14 product stages, D1-D8 engineering gates, and WP0-WP7 work packages. The plan is ready to land, but implementation should not start by directly changing runtime code. The first missing artifact is a contract pack that freezes the domain model, API/event boundaries, safety gates, dependency governance, evaluation evidence, release controls, performance budgets, and the first vertical slice.

Without this contract pack, the task board UI, project APIs, event reducers, security policy, and later Agent/Tool/Graph capabilities may each invent their own fields and state transitions.

## Goal

Create the `roadmap-domain-contracts` planning change that turns the roadmap into implementation-ready contracts while keeping the first implementation slice narrow.

## First landing scope

- Define D1 domain contracts for project tasks, task board projections, task detail projections, review results, agent drafts, tool manifests, capability cards, project memory nodes, graph runs, checkpoints, and handoff packets.
- Define D2 API, event, error, and reducer contracts for the task board and later AgentOps surfaces.
- Define D3/D6 policy, approval, audit, feature flag, rollback, and kill-switch gates.
- Define D4 reuse-first dependency ADR requirements.
- Define D5/D7 evaluation, evidence, performance, and cost budget requirements.
- Define D8 as the first vertical slice: `/projects/[id]/tasks` task board, starting with mock UI and only then moving to read projection and controlled writes.

## Explicitly out of scope

- Runtime implementation of the task board.
- New database tables unless an additive migration is later justified.
- Nuwa agent generation, Luban tool generation, graph orchestration, Autopilot automation, remote runner fleet, and desktop automation.
- Replacing the existing AgentRunner, Artifact Runtime, Project Runtime, approval flow, or SSE transport.

## Decision

Start with WP0 Contract Pack. WP1 and later work may only begin when the relevant gates pass:

- Contract Gate: D1/D2 schemas, API, events, errors, and DTOs trace to UI fields.
- Safety Gate: D3/D6 policy, approval, audit, flags, rollback, and kill switch exist for high-risk actions.
- Reuse Gate: D4 dependency ADRs and adapter boundaries exist before adding runtime dependencies.
- Evidence Gate: D5/D7 eval samples, thresholds, baselines, and failure policies exist before marking a stage done.
- Slice Gate: D8 first vertical slice is demonstrable, testable, and rollback-aware.

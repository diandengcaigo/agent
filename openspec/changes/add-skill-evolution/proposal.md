# Proposal: Skill Evolution

## Problem

AgentHub already has a live skill registry, management console, import/export
path, and usage counters, but the capability is still treated like a utility
surface instead of a first-class V8 work package.

That makes the current behavior harder to govern:

- the public V8 route and the management CRUD surface are not documented as one
  capability;
- skill import/export and usage tracking are present, but the release scope is
  not frozen around them;
- it is easy to confuse the existing registry with a new skill runtime or a
  marketplace-style expansion.

## Goal

Make skill evolution a first-class V8 capability that formalizes the existing
skill registry surface without creating a parallel runtime.

The first POC should focus on:

- skill CRUD;
- import and export of skill bundles;
- usage tracking and success-rate visibility;
- the live `/v8/skills` presentation surface;
- the existing management-console editor path;
- org-safe, auth-aware access to the registry.

## Target state

- Existing skill registry services remain the source of truth.
- `/v8/skills` becomes the canonical V8 presentation route for the capability.
- Import/export stays bundle-based and deterministic.
- Usage counters remain persisted and visible.
- No separate skill execution engine is introduced.

## Dependencies

- existing `agent-skills` CRUD and import/export routes;
- existing skill-service and usage counter updates;
- existing management console skill editor;
- existing auth / RBAC boundaries;
- existing prompt rendering path that consumes registered skills.

## POC core loop

1. Open the V8 skill registry surface.
2. Inspect the current registry and skill summary.
3. Create, update, delete, import, or export a skill.
4. Confirm the change is reflected in the registry view and usage metadata.
5. Reuse the existing prompt injection path, not a new runtime.

## Non-goals

- new agent runtime or parallel skill executor;
- marketplace or certification workflows;
- cross-organization skill sharing;
- new mobile surface;
- V7 backport work.

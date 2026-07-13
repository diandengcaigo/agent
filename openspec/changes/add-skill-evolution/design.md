# Design: Skill Evolution

## Overview

Skill evolution is a registry-first capability. The system already stores,
renders, imports, exports, and counts skills. This change makes that existing
surface an explicit V8 work package.

## Architecture

```text
Management Console
  -> /v8/skills presentation surface
  -> /api/agent-skills CRUD
  -> /api/agent-skills/import export
  -> skill-service usage tracking
  -> agent prompt rendering
```

### Primary behavior

- The registry remains the source of truth.
- The V8 page is read-only presentation plus deep links to the editor.
- CRUD remains in the existing management flow.
- Import/export stays bundle-based.
- Usage tracking is displayed from persisted counters, not inferred client-side.

### Data model

This change relies on the existing `agent_skills` table and its current fields:

- identity and ownership;
- name, description, content;
- trigger keywords and tags;
- use count and success rate;
- agent binding.

No new parallel store is introduced in the first POC.

### Boundaries

- No new skill execution runtime.
- No hidden migration path.
- No cross-org visibility.
- No alternate registry source.

## Failure handling

- Invalid imports are rejected with structured validation errors.
- Duplicate or builtin skill imports remain deterministic and explicit.
- Read-only views do not mutate the registry.

## Open questions

- Whether Alpha should add policy-based skill publishing or remain registry-only.
- Whether usage tracking needs a separate evidence export in the next stage.

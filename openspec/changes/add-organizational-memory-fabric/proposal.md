## Why

AgentHub already captures project memories, retro lessons, and workspace context, but those facts are still fragmented across project scope and ad hoc retrieval surfaces. WP4 needs a controlled organizational memory fabric so execution facts, decisions, and lessons can be written once, versioned, reviewed, and retrieved with org-level isolation.

## What Changes

- Add an `organisational memory` fabric for org-scoped records, entities, lineage, retention, and deletion.
- Support a first POC memory loop for project decisions and execution experience.
- Expose a read/write/search surface at `/v8/memory` and matching `/api/v8/memory` routes.
- Enforce organization isolation and permission filtering before retrieval results are returned.
- Preserve provenance and version lineage for every memory write, revision, conflict resolution, and deletion.
- Keep feature flags default-off so the POC cannot be mistaken for a released capability.

## Out Of Scope

- Full enterprise knowledge graph ingestion.
- Cross-org semantic recall.
- External vector database adoption as a hard dependency.
- Automated memory rewriting without review.
- Federation between organizations or tenants.

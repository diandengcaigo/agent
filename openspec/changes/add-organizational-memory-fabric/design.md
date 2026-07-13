## Design

WP4 should reuse the existing project/workspace and memory surfaces instead of introducing a parallel knowledge platform. The first POC only needs to prove that a fact can be written with source metadata, lineage, and access control, then retrieved for the same organization with the source preserved.

### Storage and scope

- Reuse the current project memory and organization patterns as the first implementation boundary.
- Treat organization filtering as a hard precondition for retrieval.
- Preserve version and lineage metadata in the memory record model.

### Control flow

1. A user or system observation creates a memory proposal.
2. The proposal is written as an active memory record with source evidence and provenance.
3. Retrieval is filtered by organization and visibility before any semantic ranking is applied.
4. Revision, conflict resolution, and deletion create a new lineage step instead of mutating history in place.
5. Audit events record reads, writes, and destructive actions.

### First POC surface

- Route: `/v8/memory`
- APIs: `GET /api/v8/memory`, `POST /api/v8/memory`, `GET /api/v8/memory/:id`, `PATCH /api/v8/memory/:id`, `DELETE /api/v8/memory/:id`, `POST /api/v8/memory/search`, `POST /api/v8/memory/:id/revise`, `POST /api/v8/memory/:id/resolve-conflict`, `GET /api/v8/memory/:id/lineage`
- Default-off flags: `v8.memory.enabled`, `v8.memory.semanticSearch`, `v8.memory.lineage`, `v8.memory.mcp`

### Risk management

- Do not allow search to bypass permission filters.
- Do not use POC memory retrieval to surface cross-org content.
- Keep deletion reversible only through explicit lineage or archive logic.
- Treat the first implementation as a controlled POC, not a production knowledge base.

### Requirement: V8 memory surface SHALL expose the organizational memory POC

AgentHub SHALL expose a V8 memory surface for the first POC that shows memory records, lineage, and retrieval status without implying that a full enterprise knowledge base is released.

#### Scenario: User opens the memory surface

- **WHEN** the user opens `/v8/memory`
- **THEN** the page shows org-scoped memory records, lineage, and search controls
- **AND** the page clearly indicates that the capability is controlled by default-off flags.

### Requirement: Memory write and search tools SHALL enforce isolation

AgentHub memory write and search tools SHALL enforce organization isolation, permission checks, and lineage/audit recording before returning results.

#### Scenario: Search request is evaluated

- **WHEN** a memory search is requested
- **THEN** the service filters by organization and permission before ranking
- **AND** the search response includes source evidence and lineage identifiers.

# Spec: platform-security

## ADDED Requirements

### Requirement: High-risk actions SHALL pass policy evaluation

Writes, shell execution, database migration, external publish, tool generation, agent generation, desktop automation, and Autopilot patching SHALL pass a policy decision before side effects.

#### Scenario: High-risk tool action
- **WHEN** a high-risk tool action is requested
- **THEN** AgentHub evaluates actor, action, resource, context, risk, and requested capability before executing the action.

### Requirement: Human gates SHALL block execution before approval

Actions requiring human approval SHALL remain pending and SHALL NOT consume runner capacity or execute external side effects before approval.

#### Scenario: Approval pending
- **WHEN** a high-risk action is waiting for approval
- **THEN** AgentHub records the pending approval and keeps the action blocked.

### Requirement: Feature flags SHALL separate UI, read, write, and automation

New roadmap capabilities SHALL be split into UI mock, read projection, write action, and automation feature flags where applicable.

#### Scenario: Write flag disabled
- **WHEN** a write-action flag is disabled
- **THEN** the UI may remain visible in read-only mode without executing writes.

### Requirement: Rollback and kill switch SHALL exist before risky enablement

Capabilities that can write files, run tools, publish externally, start automation, or change execution state SHALL define rollback behavior and a kill switch before default enablement.

#### Scenario: Capability is disabled
- **WHEN** the kill switch is activated
- **THEN** the capability degrades to read-only, manual, or unavailable mode without corrupting project facts.

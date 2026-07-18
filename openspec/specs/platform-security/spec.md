# Platform Security

## Purpose

Defines cross-platform shell, path, sandbox, and process safety rules. Detailed platform notes live in `specs/11-platform.md`.
## Requirements
### Requirement: Platform detection SHALL drive shell behavior

AgentHub MUST select shell command conventions and tool descriptions based on the current host platform.

#### Scenario: Host is POSIX
- **WHEN** AgentHub executes an AgentHub-managed bash command
- **THEN** it SHOULD use the user's login zsh/bash shell when available
- **AND** it MUST fall back to a POSIX-compatible shell invocation when the user shell cannot be resolved safely.

#### Scenario: Host is Windows
- **WHEN** bash-like tool descriptions are built
- **THEN** they use PowerShell-oriented examples and Windows blacklist language.

### Requirement: Path safety SHALL be platform-aware

Workspace path checks MUST handle case sensitivity, path separators, drive roots, and sensitive directories according to host platform.

#### Scenario: Windows path case differs
- **WHEN** a path differs only by drive-letter case
- **THEN** containment checks still evaluate correctly.

### Requirement: Command blacklist SHALL be shared

POSIX and Windows banned command patterns MUST be defined in one shared server security module and used by both tools and SDK approval bridges where applicable.

#### Scenario: Claude Code asks to run a banned command
- **WHEN** the Bash tool approval includes a matching command
- **THEN** the adapter denies the tool use.

### Requirement: Child processes SHALL be cleaned up

Long-running child processes spawned by tool or SDK boundaries MUST be aborted or terminated when the owning run or app shuts down.

#### Scenario: User aborts a run
- **WHEN** the run AbortSignal fires
- **THEN** active tool or SDK work receives cancellation.

### Requirement: SDK child process environment SHALL preserve required host basics

SDK child process environments MUST preserve required values such as PATH and HOME/USERPROFILE while applying adapter-specific isolation.

#### Scenario: Codex runs on Windows
- **WHEN** HOME is missing and USERPROFILE exists
- **THEN** the child env receives a HOME fallback.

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

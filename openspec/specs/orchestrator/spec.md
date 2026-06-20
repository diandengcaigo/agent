# Orchestrator

## Purpose

Defines the special agent workflow for planning, dispatching, and aggregating multi-agent tasks. Detailed flow lives in `specs/06-orchestrator-flow.md`.

## Requirements

### Requirement: Orchestrator SHALL be a normal Agent

The orchestrator MUST run through AgentRunner and an adapter like any other agent; it SHALL not have a separate service path.

#### Scenario: User starts a group task
- **WHEN** the conversation includes an orchestrator
- **THEN** AgentRunner executes it as an agent run
- **AND** uses orchestrator-specific prompts and tools.

### Requirement: Orchestrator SHALL plan before dispatch

The orchestration flow MUST produce a compiled and validated task plan before launching child agent runs.

#### Scenario: Plan tool is called
- **WHEN** the orchestrator calls `plan_tasks`
- **THEN** AgentRunner parses, compiles, and validates task ids, agent ids, dependencies, and acyclicity.

#### Scenario: Plan text implies missing dependencies
- **WHEN** task text references earlier task outputs but `dependsOn` omits them
- **THEN** AgentRunner adds high-confidence inferred dependencies before dispatch
- **AND** publishes and executes the compiled plan.

#### Scenario: Local workspace code project is requested
- **WHEN** the conversation workspace is local
- **AND** the user asks to create, modify, initialize, debug, or build project source files
- **THEN** the plan prompt tells the orchestrator to prefer agents with file/command tools
- **AND** the plan should use `acceptanceCriteria` for local file and command outcomes instead of `expectedOutputs`.

#### Scenario: Code task contract is normalized
- **WHEN** the compiled plan contains a code implementation task
- **THEN** AgentRunner ensures the task has a required `project` expected output
- **AND** ensures the task has acceptance/evidence requirements for a successful runnable verification command.

### Requirement: Child tasks SHALL respect dependency order and semantic reports

AgentRunner MUST execute dispatch tasks as a DAG and skip dependent tasks when prerequisites fail, required inputs cannot be resolved, or the child task does not report a successful semantic outcome.

#### Scenario: Upstream task fails
- **WHEN** a task dependency ends with status `failed`
- **THEN** dependent tasks are skipped
- **AND** dispatch events include the blocking reason.

#### Scenario: Downstream task is missing a required input artifact
- **WHEN** a downstream task declares a required input from an upstream output key
- **AND** the upstream result has no artifact bound to that key
- **THEN** the downstream task is skipped before launch
- **AND** dispatch events include the missing input reason.

#### Scenario: Child run completes without a task report
- **WHEN** a child run ends with status `complete`
- **AND** it did not call `report_task_result`
- **THEN** the dispatch task is treated as `failed`
- **AND** dependent tasks are skipped.

#### Scenario: Child task reports failed acceptance
- **WHEN** a child run calls `report_task_result`
- **AND** the report status is not `complete` or an acceptance result is missing/failed
- **THEN** the dispatch task is treated as `failed`
- **AND** dependent tasks are skipped.

#### Scenario: Code task lacks runnable verification
- **WHEN** a code implementation child task reports `complete`
- **AND** recorded command evidence has no successful non-prepare build, compile, test, lint, or typecheck command
- **THEN** the dispatch task is treated as `failed`
- **AND** the existing retry or replan flow may remediate it.

#### Scenario: Code task lacks project output
- **WHEN** a code implementation child task reports `complete`
- **AND** no required `project` output can be created and bound from workspace file writes
- **THEN** the dispatch task is treated as `failed`
- **AND** the existing retry or replan flow may remediate it.

#### Scenario: Replan references a previous-round task
- **WHEN** a remediation plan depends on a task id from an earlier dispatch round
- **THEN** AgentRunner treats that previous task as a resolved external dependency
- **AND** validates and executes the remediation plan without requiring the previous task to be repeated in the new plan.

### Requirement: Dispatch task state SHALL be scheduler-owned

AgentHub MUST store scheduler-owned dispatch task state separately from agent-reported status. Agent reports may request progress, blocked, handoff, or final-result submission, but only AgentHub may transition a task to `completed`, `failed`, or `cancelled`.

#### Scenario: Child submits final result
- **WHEN** a child task calls `report_task_result`
- **THEN** AgentHub records a `result_submitted` task event
- **AND** transitions the task to `verifying`
- **AND** only transitions to `completed` after evidence and acceptance gates pass.

#### Scenario: Child reports blocked
- **WHEN** a child task calls `report_task_status` with `type="blocked"`
- **THEN** AgentHub maps the blocker to `waiting_dependency`, `waiting_input`, `waiting_approval`, a replan, or `failed`
- **AND** records a typed `task_blocked` event.

### Requirement: Handoff requests SHALL preserve Orchestrator dispatch authority

Agent handoff reports MUST be treated as requests with suggested recipients. Orchestrator policy, user edits, capability matching, conflicts, and risk classification determine the final recipient.

#### Scenario: Agent requests handoff to Reviewer
- **WHEN** a child task reports `handoff_requested` with `suggestedToAgentId`
- **THEN** AgentHub computes system risk and a handoff decision
- **AND** either auto-dispatches a low-risk task or creates a pending handoff approval.

### Requirement: Task events SHALL be durable and typed

AgentHub MUST write typed task events transactionally with task state changes. The execution stream UI SHALL render from task events and pending handoffs, not from natural-language parsing.

#### Scenario: Task state changes
- **WHEN** dispatch task state changes
- **THEN** AgentHub updates current state and inserts the corresponding task event in the same database transaction.

### Requirement: Child task context SHALL include transitive upstream artifacts

AgentRunner MUST include artifact summaries from the full dependency closure in child prompts.

#### Scenario: Downstream review depends on implementation
- **WHEN** review task `t4` depends on `t3`, and `t3` depends on `t1` and `t2`
- **THEN** the review prompt includes artifact summaries from `t1`, `t2`, and `t3`.

### Requirement: Aggregation SHALL summarize child outputs

After child tasks finish, the orchestrator MUST run an aggregate stage that sees task results and produces the final response.

#### Scenario: All child tasks complete
- **WHEN** the DAG has no remaining runnable tasks
- **THEN** AgentRunner builds an aggregate prompt
- **AND** runs the orchestrator without `plan_tasks`.

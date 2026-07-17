# Agent Permission Isolation

## Current v1 Boundaries

- Agent identity is stored and routed by `agentId`; display names are only presentation metadata.
- Custom agents use configured `toolNames`, resolved through the AgentHub tool registry.
- SDK adapters use their runtime tool surfaces, with AgentHub MCP tools filtered from the run `toolNames`.
- Orchestrator planning runs receive `plan_tasks`; aggregate runs explicitly remove `plan_tasks`.
- Child tasks that participate in native scheduler tracking receive `report_task_status` and `report_task_result`.
- Handoff risk is classified from requested tools, permissions, actions, registry unknowns, target resolution, lineage depth, duplicate request status, and scheduler context.
- High-risk handoffs require approval; low-risk read-only or artifact-only handoffs may auto-dispatch when the feature flag and allowed kind permit it.
- Task events provide the audit stream for scheduler-owned transitions.
- Agents may define `workspacePathAllowlist`; an empty list preserves full effective workspace access, while a non-empty list restricts agent filesystem tools to those workspace-relative paths.

## Tool And Permission Matrix

| Surface | Current examples | v1 behavior | Handoff risk default |
| --- | --- | --- | --- |
| Read tools | `fs_read`, `fs_list`, `read_artifact`, `read_attachment` | May auto-dispatch when target is resolved, permission is `workspace_read`, and read-only auto-dispatch is enabled. | low |
| Artifact write tools | `write_artifact` | Assignable to custom agents; not auto-dispatched by the current handoff risk policy. | low unless another risk reason applies |
| Workspace write tools | `fs_write` | Assignable to custom agents; requires handoff approval because it is not an auto-dispatch tool and is medium risk. | medium |
| Execute tools | `bash` | Assignable to custom agents and review presets; command execution is separately constrained by command approval, platform blacklists, and workspace cwd rules. | medium |
| Publish tools | `deploy_artifact`, `deploy_workspace` | Assignable to custom agents; deploy requests are high risk when declared as requested tools or actions. | high |
| Orchestration tools | `plan_tasks` | Registered server tool, but not exposed in agent builder presets; used by Orchestrator planning runs. | role-specific |
| Reporting tools | `report_task_status`, `report_task_result` | Added for scheduler-tracked child task runs so agents can report progress, blockers, handoffs, and final results. | role-specific |
| Read permission | `workspace_read` | Required for read-only auto-dispatch. | low |
| Write permission | `workspace_write` | Requires handoff approval and is recorded as a medium risk reason. | medium |
| Hard permissions | `dependency_install`, `external_publish` | High risk when declared by a handoff. | high |
| Hard actions | `delete_file`, `move_file`, `database_migration`, `deploy`, `external_publish`, `security_policy_change` | High risk when declared by a handoff. | high |

## v1 Rules

- Persisted routing uses agent ids, not display names.
- Custom agent tool access is the intersection of configured `toolNames` and registered AgentHub tools.
- SDK agent tool access is adapter-filtered from the run `toolNames`; SDK agents do not persist custom `toolNames`.
- Agent filesystem access is the intersection of the conversation effective workspace and the agent `workspacePathAllowlist`.
- Invalid allowlist entries that escape the workspace are ignored; an explicitly configured allowlist with no valid entries denies all agent filesystem access.
- Only Orchestrator planning runs should receive `plan_tasks`.
- Native scheduler child tasks must receive reporting tools.
- Unknown requested capabilities, tools, permissions, or actions remain visible to risk classification and add a medium risk reason.
- Missing or ambiguous handoff targets require approval.
- Handoffs at or beyond the configured maximum depth are high risk.
- Duplicate handoff requests are medium risk and require approval.
- Handoffs requesting deploy, migration, external publish, cross-workspace, cross-conversation, or security policy changes are high risk and require approval.

## Known Limits

- SDK adapter tool surfaces are filtered differently from custom tool registry entries.
- `bash` handoff risk is medium by default; destructive command prevention is handled by the command approval and blacklist layers.
- Artifact write requests are not treated as medium risk unless another requested tool, permission, action, or scheduler context raises the risk.
- Agent workspace path allowlists are configured in the Agent create/edit dialog as workspace-relative entries.
- Long-running cross-conversation handoff is outside v1.
- Full audit dashboard is outside v1; task events are the current audit substrate.

## UI Coverage

- Agent creation and editing now render a first-class permission matrix derived from configured `toolNames`.
- The matrix keeps disabled permission rows visible so users can see both enabled and closed boundaries.
- Agent detail popovers show whether workspace access is unrestricted or limited to configured allowlist paths.
- SDK agents show an AgentHub-side boundary summary, while the actual runtime tool surface remains owned by the SDK adapter.

## Next Hardening Candidates

- Add per-agent audit views grouped by conversation, task, and agent id.

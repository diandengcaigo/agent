/**
 * PAAC Kernel — runtime kernel types.
 * Re-exports from agent-runner-types and agent-runner-runtime.
 */
export type {
  RunArgs,
  RunResult,
  RunExecutionResult,
  ChildTaskContext,
  MaterializedHandoff,
  AgentTargetResolution,
  HandoffTargetOutcome,
} from '../../agent-runner-types'

export {
  buildAdapterInput,
  consumeStream,
} from '../../agent-runner-runtime'

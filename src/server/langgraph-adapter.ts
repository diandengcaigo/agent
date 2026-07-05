import { existsSync } from 'node:fs'
import { join } from 'node:path'

export interface LangGraphAdapterSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  contractReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

const CONTRACT_FILES = [
  'docs/paac-langgraph-adapter.md',
  'docs/paac-langgraph-adapter-gate.md',
  'docs/paac-langgraph-adapter-evidence.md',
  'docs/paac-langgraph-adapter-operator.md',
  'docs/paac-runtime-extension-prs.md',
  'specs/17-orchestrator-plan-review.md',
]

export function getLangGraphAdapterSummary(): LangGraphAdapterSummary {
  const allDocsPresent = CONTRACT_FILES.every((path) => existsSync(join(process.cwd(), path)))

  return {
    defaultOrchestratorReady: existsSync(join(process.cwd(), 'specs/17-orchestrator-plan-review.md')),
    runtimePortReady: existsSync(join(process.cwd(), 'docs/paac-agent-runtime-port.md')),
    contractReady: allDocsPresent,
    wiringReady: false,
    status: allDocsPresent ? 'warn' : 'fail',
    current: allDocsPresent
      ? 'LangGraph is standardized as an adapter contract; wiring remains pending.'
      : 'LangGraph adapter contract docs are incomplete.',
    controls: [
      'Keep the built-in orchestrator as the default path.',
      'Map LangGraph only through the adapter contract boundary.',
      'Do not merge workflow / DAG wiring back into the core domain.',
    ],
    evidence: [
      ...CONTRACT_FILES,
      'docs/paac-agent-runtime-port.md',
      'src/server/runtime-provider-catalog.ts',
    ],
  }
}

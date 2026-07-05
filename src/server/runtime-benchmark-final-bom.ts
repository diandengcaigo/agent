import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface RuntimeBenchmarkFinalBomEntry {
  id: string
  title: string
  status: 'pass' | 'warn' | 'fail'
  evidence: string[]
}

export interface RuntimeBenchmarkFinalBomSummary {
  runtimeCatalogCount: number
  contractCoverageCount: number
  benchmarkWiringReady: boolean
  finalBomReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  benchmarkEntries: RuntimeBenchmarkFinalBomEntry[]
  finalBomEntries: RuntimeBenchmarkFinalBomEntry[]
  controls: string[]
  evidence: string[]
}

const CONTRACT_TARGETS: Array<{ id: string; title: string; doc: string }> = [
  { id: 'PAAC-157', title: 'Agent Runtime Port', doc: 'docs/paac-agent-runtime-port.md' },
  { id: 'PAAC-158', title: 'LangGraph Adapter 标准化', doc: 'docs/paac-langgraph-adapter.md' },
  { id: 'PAAC-159', title: 'OpenAI Agents SDK Adapter', doc: 'docs/paac-openai-agents-sdk-adapter.md' },
  { id: 'PAAC-160', title: 'A2A Runtime Gateway', doc: 'docs/paac-a2a-runtime-gateway.md' },
  { id: 'PAAC-161', title: 'CrewAI Contract Spike', doc: 'docs/paac-crewai-contract-spike.md' },
  { id: 'PAAC-162', title: 'AgentScope Contract Spike', doc: 'docs/paac-agentscope-contract-spike.md' },
  { id: 'PAAC-163', title: 'MetaGPT Team Template', doc: 'docs/paac-metagpt-team-template.md' },
  { id: 'PAAC-164', title: 'Dify/Flowise Provider Adapter', doc: 'docs/paac-dify-flowise-provider-adapter.md' },
  { id: 'PAAC-165', title: 'LlamaIndex Retrieval Adapter', doc: 'docs/paac-llamaindex-retrieval-adapter.md' },
]

export function getRuntimeBenchmarkFinalBom(): RuntimeBenchmarkFinalBomSummary {
  const runtimeCatalog = listRuntimeProviderCatalog()
  const benchmarkEntries = CONTRACT_TARGETS.map((item) => {
    const documented = existsSync(join(process.cwd(), item.doc))
    return {
      id: item.id,
      title: item.title,
      status: documented ? 'pass' : 'fail',
      evidence: [item.doc],
    } satisfies RuntimeBenchmarkFinalBomEntry
  })
  const contractCoverageCount = benchmarkEntries.filter((entry) => entry.status === 'pass').length
  const benchmarkWiringReady = false
  const finalBomReady = runtimeCatalog.length > 0 && contractCoverageCount === CONTRACT_TARGETS.length
  const status: RuntimeBenchmarkFinalBomSummary['status'] = finalBomReady ? 'warn' : 'fail'

  return {
    runtimeCatalogCount: runtimeCatalog.length,
    contractCoverageCount,
    benchmarkWiringReady,
    finalBomReady,
    status,
    current: finalBomReady
      ? 'Runtime catalog and contract coverage are ready; benchmark wiring is still pending.'
      : 'Runtime benchmark or final BOM coverage is incomplete.',
    benchmarkEntries,
    finalBomEntries: benchmarkEntries,
    controls: [
      'Runtime catalog stays the source of truth for supported adapters.',
      'Final BOM only records the runtime directories whose boundary docs exist.',
      'Benchmark wiring remains pending until a dedicated measurement pipeline lands.',
    ],
    evidence: [
      'docs/paac-runtime-extension-prs.md',
      'docs/paac-runtime-benchmark-final-bom.md',
      'docs/paac-runtime-benchmark-final-bom-gate.md',
      'docs/paac-runtime-benchmark-final-bom-evidence.md',
      'docs/paac-runtime-benchmark-final-bom-operator.md',
      'src/server/runtime-provider-catalog.ts',
      ...benchmarkEntries.flatMap((entry) => entry.evidence),
    ],
  }
}

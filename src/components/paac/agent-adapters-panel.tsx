'use client'

import Link from 'next/link'
import { StatBlock, EmptyState } from '@/components/paac/page-helpers'

/* ------------------------------------------------------------------ */
/*  Shared sub-types (extracted from page.tsx local types)            */
/* ------------------------------------------------------------------ */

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

export interface OpenAIAgentsSdkAdapterSummary {
  existingProviderPathsReady: boolean
  runtimePortReady: boolean
  langGraphContractReady: boolean
  contractReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export interface A2ARuntimeGatewaySummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayContractReady: boolean
  gatewayWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

export interface CrewAIContractSpikeSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  crewAIContractReady: boolean
  crewAIWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

export interface AgentScopeContractSpikeSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  agentScopeContractReady: boolean
  agentScopeWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

export interface MetaGPTTeamTemplateSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  adapterStandardizationReady: boolean
  gatewayBoundaryReady: boolean
  contractSpikeReady: boolean
  metaGPTTemplateReady: boolean
  metaGPTWiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

export interface DifyFlowiseProviderAdapterSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  providerContractReady: boolean
  operatorGuideReady: boolean
  evidenceReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

export interface LlamaIndexRetrievalAdapterSummary {
  defaultOrchestratorReady: boolean
  runtimePortReady: boolean
  providerBoundaryReady: boolean
  retrievalContractReady: boolean
  operatorGuideReady: boolean
  wiringReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: Array<{
    id: string
    title: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    current: string
    evidence: string[]
  }>
}

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

export interface AgentAdaptersPanelProps {
  langGraphAdapterSummary: LangGraphAdapterSummary | null
  openAIAgentsSdkAdapterSummary: OpenAIAgentsSdkAdapterSummary | null
  a2ARuntimeGatewaySummary: A2ARuntimeGatewaySummary | null
  crewaiContractSpikeSummary: CrewAIContractSpikeSummary | null
  agentScopeContractSpikeSummary: AgentScopeContractSpikeSummary | null
  metaGPTTeamTemplateSummary: MetaGPTTeamTemplateSummary | null
  difyFlowiseProviderAdapterSummary: DifyFlowiseProviderAdapterSummary | null
  llamaIndexRetrievalAdapterSummary: LlamaIndexRetrievalAdapterSummary | null
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function AgentAdaptersPanel({
  langGraphAdapterSummary,
  openAIAgentsSdkAdapterSummary,
  a2ARuntimeGatewaySummary,
  crewaiContractSpikeSummary,
  agentScopeContractSpikeSummary,
  metaGPTTeamTemplateSummary,
  difyFlowiseProviderAdapterSummary,
  llamaIndexRetrievalAdapterSummary,
}: AgentAdaptersPanelProps) {
  return (
    <section className="grid gap-4">
      {/* ---- LangGraph adapter ---- */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            LangGraph adapter
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Contract ready"
              value={langGraphAdapterSummary?.contractReady ? 1 : 0}
              sublabel={langGraphAdapterSummary?.contractReady ? 'docs and spec present' : 'contract incomplete'}
            />
            <StatBlock
              label="Wiring"
              value={langGraphAdapterSummary?.wiringReady ? 1 : 0}
              sublabel={langGraphAdapterSummary?.wiringReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {langGraphAdapterSummary?.current ?? 'LangGraph adapter summary unavailable'}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Adapter controls
          </div>
          <div className="mt-2 grid gap-2">
            {langGraphAdapterSummary?.controls.length ? (
              langGraphAdapterSummary.controls.map((control) => (
                <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {control}
                </div>
              ))
            ) : (
              <EmptyState>暂无 LangGraph 控制项。</EmptyState>
            )}
          </div>
          <div className="mt-3">
            <Link
              href="/api/paac/langgraph-adapter"
              className="inline-flex w-full items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open LangGraph JSON
            </Link>
          </div>
        </div>
      </div>

      {/* ---- OpenAI Agents SDK adapter ---- */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            OpenAI Agents SDK adapter
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Contract ready"
              value={openAIAgentsSdkAdapterSummary?.contractReady ? 1 : 0}
              sublabel={openAIAgentsSdkAdapterSummary?.contractReady ? 'docs and spec present' : 'contract incomplete'}
            />
            <StatBlock
              label="Wiring"
              value={openAIAgentsSdkAdapterSummary?.wiringReady ? 1 : 0}
              sublabel={openAIAgentsSdkAdapterSummary?.wiringReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {openAIAgentsSdkAdapterSummary?.current ?? 'OpenAI Agents SDK adapter summary unavailable'}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            OpenAI controls
          </div>
          <div className="mt-2 grid gap-2">
            {openAIAgentsSdkAdapterSummary?.controls.length ? (
              openAIAgentsSdkAdapterSummary.controls.map((control) => (
                <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {control}
                </div>
              ))
            ) : (
              <EmptyState>暂无 OpenAI Agents SDK 控制项。</EmptyState>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/openai-agents-sdk-adapter"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open OpenAI JSON
            </Link>
            <Link
              href="/docs/paac-openai-agents-sdk-adapter.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open OpenAI boundary
            </Link>
          </div>
        </div>
      </div>

      {/* ---- A2A runtime gateway ---- */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            A2A runtime gateway
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Gateway contract"
              value={a2ARuntimeGatewaySummary?.gatewayContractReady ? 1 : 0}
              sublabel={a2ARuntimeGatewaySummary?.gatewayContractReady ? 'docs and spec present' : 'contract incomplete'}
            />
            <StatBlock
              label="Wiring"
              value={a2ARuntimeGatewaySummary?.gatewayWiringReady ? 1 : 0}
              sublabel={a2ARuntimeGatewaySummary?.gatewayWiringReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {a2ARuntimeGatewaySummary?.current ?? 'A2A runtime gateway summary unavailable'}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            A2A controls
          </div>
          <div className="mt-2 grid gap-2">
            {a2ARuntimeGatewaySummary?.controls.length ? (
              a2ARuntimeGatewaySummary.controls.map((control) => (
                <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {control}
                </div>
              ))
            ) : (
              <EmptyState>暂无 A2A 控制项。</EmptyState>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/a2a-runtime-gateway"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open A2A JSON
            </Link>
            <Link
              href="/docs/paac-a2a-runtime-gateway.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open A2A boundary
            </Link>
          </div>
        </div>
      </div>

      {/* ---- CrewAI contract spike ---- */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            CrewAI contract spike
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Contract ready"
              value={crewaiContractSpikeSummary?.crewAIContractReady ? 1 : 0}
              sublabel={crewaiContractSpikeSummary?.crewAIContractReady ? 'docs and spec present' : 'contract incomplete'}
            />
            <StatBlock
              label="Wiring"
              value={crewaiContractSpikeSummary?.crewAIWiringReady ? 1 : 0}
              sublabel={crewaiContractSpikeSummary?.crewAIWiringReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {crewaiContractSpikeSummary?.current ?? 'CrewAI contract spike summary unavailable'}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            CrewAI controls
          </div>
          <div className="mt-2 grid gap-2">
            {crewaiContractSpikeSummary?.controls.length ? (
              crewaiContractSpikeSummary.controls.map((control) => (
                <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {control}
                </div>
              ))
            ) : (
              <EmptyState>暂无 CrewAI 控制项。</EmptyState>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/crewai-contract-spike"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open CrewAI JSON
            </Link>
            <Link
              href="/docs/paac-crewai-contract-spike.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open CrewAI boundary
            </Link>
          </div>
        </div>
      </div>

      {/* ---- AgentScope contract spike ---- */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            AgentScope contract spike
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Contract ready"
              value={agentScopeContractSpikeSummary?.agentScopeContractReady ? 1 : 0}
              sublabel={agentScopeContractSpikeSummary?.agentScopeContractReady ? 'docs and spec present' : 'contract incomplete'}
            />
            <StatBlock
              label="Wiring"
              value={agentScopeContractSpikeSummary?.agentScopeWiringReady ? 1 : 0}
              sublabel={agentScopeContractSpikeSummary?.agentScopeWiringReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {agentScopeContractSpikeSummary?.current ?? 'AgentScope contract spike summary unavailable'}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            AgentScope controls
          </div>
          <div className="mt-2 grid gap-2">
            {agentScopeContractSpikeSummary?.controls.length ? (
              agentScopeContractSpikeSummary.controls.map((control) => (
                <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {control}
                </div>
              ))
            ) : (
              <EmptyState>暂无 AgentScope 控制项。</EmptyState>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/agentscope-contract-spike"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open AgentScope JSON
            </Link>
            <Link
              href="/docs/paac-agentscope-contract-spike.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open AgentScope boundary
            </Link>
          </div>
        </div>
      </div>

      {/* ---- MetaGPT team template ---- */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            MetaGPT team template
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Template ready"
              value={metaGPTTeamTemplateSummary?.metaGPTTemplateReady ? 1 : 0}
              sublabel={metaGPTTeamTemplateSummary?.metaGPTTemplateReady ? 'docs and spec present' : 'template incomplete'}
            />
            <StatBlock
              label="Wiring"
              value={metaGPTTeamTemplateSummary?.metaGPTWiringReady ? 1 : 0}
              sublabel={metaGPTTeamTemplateSummary?.metaGPTWiringReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {metaGPTTeamTemplateSummary?.current ?? 'MetaGPT team template summary unavailable'}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            MetaGPT controls
          </div>
          <div className="mt-2 grid gap-2">
            {metaGPTTeamTemplateSummary?.controls.length ? (
              metaGPTTeamTemplateSummary.controls.map((control) => (
                <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {control}
                </div>
              ))
            ) : (
              <EmptyState>暂无 MetaGPT 控制项。</EmptyState>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/metagpt-team-template"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open MetaGPT JSON
            </Link>
            <Link
              href="/docs/paac-metagpt-team-template.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open MetaGPT boundary
            </Link>
          </div>
        </div>
      </div>

      {/* ---- Dify/Flowise provider adapter ---- */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Dify/Flowise provider adapter
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Provider contract"
              value={difyFlowiseProviderAdapterSummary?.providerContractReady ? 1 : 0}
              sublabel={difyFlowiseProviderAdapterSummary?.providerContractReady ? 'docs present' : 'contract incomplete'}
            />
            <StatBlock
              label="Wiring"
              value={difyFlowiseProviderAdapterSummary?.wiringReady ? 1 : 0}
              sublabel={difyFlowiseProviderAdapterSummary?.wiringReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {difyFlowiseProviderAdapterSummary?.current ?? 'Dify / Flowise provider summary unavailable'}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Dify/Flowise controls
          </div>
          <div className="mt-2 grid gap-2">
            {difyFlowiseProviderAdapterSummary?.controls.length ? (
              difyFlowiseProviderAdapterSummary.controls.map((control) => (
                <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {control}
                </div>
              ))
            ) : (
              <EmptyState>暂无 Dify/Flowise 控制项。</EmptyState>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/dify-flowise-provider-adapter"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open Dify/Flowise JSON
            </Link>
            <Link
              href="/docs/paac-dify-flowise-provider-adapter.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open Dify/Flowise boundary
            </Link>
          </div>
        </div>
      </div>

      {/* ---- LlamaIndex retrieval adapter ---- */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            LlamaIndex retrieval adapter
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Retrieval contract"
              value={llamaIndexRetrievalAdapterSummary?.retrievalContractReady ? 1 : 0}
              sublabel={llamaIndexRetrievalAdapterSummary?.retrievalContractReady ? 'docs present' : 'contract incomplete'}
            />
            <StatBlock
              label="Wiring"
              value={llamaIndexRetrievalAdapterSummary?.wiringReady ? 1 : 0}
              sublabel={llamaIndexRetrievalAdapterSummary?.wiringReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {llamaIndexRetrievalAdapterSummary?.current ?? 'LlamaIndex retrieval summary unavailable'}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            LlamaIndex controls
          </div>
          <div className="mt-2 grid gap-2">
            {llamaIndexRetrievalAdapterSummary?.controls.length ? (
              llamaIndexRetrievalAdapterSummary.controls.map((control) => (
                <div key={control} className="rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
                  {control}
                </div>
              ))
            ) : (
              <EmptyState>暂无 LlamaIndex 控制项。</EmptyState>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/llamaindex-retrieval-adapter"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open LlamaIndex JSON
            </Link>
            <Link
              href="/docs/paac-llamaindex-retrieval-adapter.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open LlamaIndex boundary
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

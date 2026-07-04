import { existsSync } from 'node:fs'

import { listRuntimeProviderCatalog } from './runtime-provider-catalog'

export interface AgentRuntimePortSummary {
  runtimeCatalogReady: boolean
  managementSurfaceReady: boolean
  acceptanceHookReady: boolean
  dossierHookReady: boolean
  adapterExpansionReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export function getAgentRuntimePortSummary(): AgentRuntimePortSummary {
  const runtimeCatalogReady = listRuntimeProviderCatalog().length > 0
  const managementSurfaceReady = existsSync('src/app/management/paac/page.tsx')
  const acceptanceHookReady = existsSync('src/server/paac-enterprise-acceptance.ts')
  const dossierHookReady = existsSync('src/server/paac-delivery-dossier.ts')

  return {
    runtimeCatalogReady,
    managementSurfaceReady,
    acceptanceHookReady,
    dossierHookReady,
    adapterExpansionReady: false,
    status: 'warn',
    current: runtimeCatalogReady
      ? 'Runtime catalog and management surface are visible; adapters remain future expansion.'
      : 'Runtime catalog is not available yet.',
    controls: [
      'Keep runtime provider catalog as the current boundary.',
      'Treat LangGraph / OpenAI / A2A / adapter expansion as separate PRs.',
      'Do not merge adapter work back into the core domain boundary.',
    ],
    evidence: [
      'src/server/runtime-provider-catalog.ts',
      'src/app/api/runtime/providers/route.ts',
      'src/server/paac-enterprise-acceptance.ts',
      'src/server/paac-delivery-dossier.ts',
      'docs/paac-agent-runtime-port.md',
      'docs/paac-agent-runtime-port-operator.md',
    ],
  }
}

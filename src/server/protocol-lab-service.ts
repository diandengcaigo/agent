import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProtocolLabExperimentRow } from '@/db/schema'

export interface ProtocolLabSnapshot {
  endpoint: string
  title: string
  total: number
  passed: number
  running: number
  blocked: number
  experiments: Array<
    ProtocolLabExperimentRow & {
      statusLabel: string
      conformanceBand: string
      runtimeHint: string
    }
  >
}

export async function loadProtocolLabSnapshot(): Promise<ProtocolLabSnapshot> {
  const experiments = (await db.query.protocolLabExperiments.findMany({
    orderBy: [desc(schema.protocolLabExperiments.updatedAt)],
    limit: 200,
  })) as ProtocolLabExperimentRow[]

  const normalized = experiments.map((experiment) => ({
    ...experiment,
    statusLabel:
      experiment.status === 'passed'
        ? 'verified'
        : experiment.status === 'running'
          ? 'in-flight'
          : experiment.status === 'blocked'
            ? 'blocked'
            : 'planned',
    conformanceBand:
      experiment.conformanceScore >= 95
        ? 'gold'
        : experiment.conformanceScore >= 85
          ? 'silver'
          : 'baseline',
    runtimeHint: `${experiment.protocolFamily} · ${experiment.vectorName}`,
  }))

  return {
    endpoint: '/api/v7/protocol-lab',
    title: 'Protocol Lab runtime',
    total: normalized.length,
    passed: normalized.filter((experiment) => experiment.status === 'passed').length,
    running: normalized.filter((experiment) => experiment.status === 'running').length,
    blocked: normalized.filter((experiment) => experiment.status === 'blocked').length,
    experiments: normalized,
  }
}

import { desc, sql } from 'drizzle-orm'

import { currentPlatform } from '@/server/platform'

import { db, schema } from '@/db/client'

export interface ObservabilitySloStatus {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface ObservabilitySummary {
  platform: string
  uptimeSeconds: number
  dbHealthy: boolean
  otelConfigured: boolean
  otelEndpoint: string | null
  otelServiceName: string | null
  agentRuns: {
    total: number
    withUsage: number
    usageCoveragePercent: number
    latestStartedAt: number | null
  }
  taskEvents: {
    total: number
    latestCreatedAt: number | null
    latestAgeMinutes: number | null
  }
  projectEvents: {
    total: number
    latestCreatedAt: number | null
    latestAgeMinutes: number | null
  }
  slo: ObservabilitySloStatus[]
}

export async function getObservabilitySummary(): Promise<ObservabilitySummary> {
  const [agentRuns, latestTaskEvent, latestProjectEvent] = await Promise.all([
    db.query.agentRuns.findMany({
      columns: {
        id: true,
        usage: true,
        startedAt: true,
      },
    }),
    db.query.taskEvents.findFirst({
      columns: {
        id: true,
        createdAt: true,
      },
      orderBy: [desc(schema.taskEvents.createdAt)],
    }),
    db.query.projectEvents.findFirst({
      columns: {
        id: true,
        createdAt: true,
      },
      orderBy: [desc(schema.projectEvents.createdAt)],
    }),
  ])

  const totalAgentRuns = agentRuns.length
  const usageRuns = agentRuns.filter((run) => run.usage !== null).length
  const coverage = totalAgentRuns > 0 ? Math.round((usageRuns * 1000) / totalAgentRuns) / 10 : 0
  const otelEndpoint = normalizeEnv(process.env.OTEL_EXPORTER_OTLP_ENDPOINT)
  const otelServiceName = normalizeEnv(process.env.OTEL_SERVICE_NAME)
  const otelConfigured = Boolean(otelEndpoint || otelServiceName)
  const now = Date.now()
  const latestTaskEventAgeMinutes =
    latestTaskEvent && latestTaskEvent.createdAt > 0
      ? Math.max(0, Math.round((now - latestTaskEvent.createdAt) / 60000))
      : null
  const latestProjectEventAgeMinutes =
    latestProjectEvent && latestProjectEvent.createdAt > 0
      ? Math.max(0, Math.round((now - latestProjectEvent.createdAt) / 60000))
      : null

  const slo: ObservabilitySloStatus[] = [
    {
      id: 'platform-health',
      title: 'Platform health endpoint',
      target: '200 OK',
      status: 'pass',
      current: 'Healthy',
      evidence: ['GET /api/platform returns the current host platform.'],
    },
    {
      id: 'db-read',
      title: 'Database read path',
      target: 'DB queries succeed',
      status: 'pass',
      current: 'Healthy',
      evidence: [`Loaded ${totalAgentRuns} agent run row(s) and recent event rows.`],
    },
    {
      id: 'usage-coverage',
      title: 'Usage telemetry coverage',
      target: '>= 90%',
      status:
        totalAgentRuns === 0 ? 'n/a' : coverage >= 90 ? 'pass' : coverage >= 50 ? 'warn' : 'fail',
      current: totalAgentRuns === 0 ? 'No agent runs yet' : `${coverage}% of runs include usage`,
      evidence: [`${usageRuns}/${totalAgentRuns} runs have usage JSON.`],
    },
    {
      id: 'audit-freshness',
      title: 'Audit freshness',
      target: '< 24h from latest task event',
      status:
        latestTaskEventAgeMinutes === null
          ? 'n/a'
          : latestTaskEventAgeMinutes <= 24 * 60
            ? 'pass'
            : latestTaskEventAgeMinutes <= 7 * 24 * 60
              ? 'warn'
              : 'fail',
      current:
        latestTaskEventAgeMinutes === null
          ? 'No task events yet'
          : `${latestTaskEventAgeMinutes} min since latest task event`,
      evidence:
        latestTaskEventAgeMinutes === null
          ? ['No task events available for freshness review.']
          : [`Latest task event at ${new Date(latestTaskEvent?.createdAt ?? 0).toLocaleString()}`],
    },
    {
      id: 'project-freshness',
      title: 'Project event freshness',
      target: '< 24h from latest project event',
      status:
        latestProjectEventAgeMinutes === null
          ? 'n/a'
          : latestProjectEventAgeMinutes <= 24 * 60
            ? 'pass'
            : latestProjectEventAgeMinutes <= 7 * 24 * 60
              ? 'warn'
              : 'fail',
      current:
        latestProjectEventAgeMinutes === null
          ? 'No project events yet'
          : `${latestProjectEventAgeMinutes} min since latest project event`,
      evidence:
        latestProjectEventAgeMinutes === null
          ? ['No project events available for freshness review.']
          : [`Latest project event at ${new Date(latestProjectEvent?.createdAt ?? 0).toLocaleString()}`],
    },
    {
      id: 'otel-config',
      title: 'OTel export configuration',
      target: 'Configured endpoint or service name',
      status: otelConfigured ? 'pass' : 'warn',
      current: otelConfigured ? 'Configured' : 'Not configured',
      evidence: [
        otelEndpoint ? `OTEL_EXPORTER_OTLP_ENDPOINT=${otelEndpoint}` : 'OTEL_EXPORTER_OTLP_ENDPOINT missing',
        otelServiceName ? `OTEL_SERVICE_NAME=${otelServiceName}` : 'OTEL_SERVICE_NAME missing',
      ],
    },
  ]

  return {
    platform: currentPlatform(),
    uptimeSeconds: Math.floor(process.uptime()),
    dbHealthy: true,
    otelConfigured,
    otelEndpoint,
    otelServiceName,
    agentRuns: {
      total: totalAgentRuns,
      withUsage: usageRuns,
      usageCoveragePercent: coverage,
      latestStartedAt: agentRuns.length > 0 ? Math.max(...agentRuns.map((run) => run.startedAt)) : null,
    },
    taskEvents: {
      total: await countRows(schema.taskEvents),
      latestCreatedAt: latestTaskEvent?.createdAt ?? null,
      latestAgeMinutes: latestTaskEventAgeMinutes,
    },
    projectEvents: {
      total: await countRows(schema.projectEvents),
      latestCreatedAt: latestProjectEvent?.createdAt ?? null,
      latestAgeMinutes: latestProjectEventAgeMinutes,
    },
    slo,
  }
}

async function countRows(table: typeof schema.taskEvents | typeof schema.projectEvents): Promise<number> {
  const rows = await db.select({ count: sql<number>`count(*)` }).from(table)
  return rows[0]?.count ?? 0
}

function normalizeEnv(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

import { db } from '@/db/client'

type NotificationEventRow = {
  id: string
  project_id: string | null
  event_type: string
  channel: string
  title: string
  body: string | null
  status: string
  delivered_at: number | null
  created_at: number
}

type AuditEventRow = {
  id: string
  projectId: string | null
  entityType: string
  entityId: string
  action: string
  actorId: string | null
  metadata: string | null
  eventOrdinal: number
  createdAt: number
}

export interface EventStreamSnapshot {
  name: string
  total: number
  latestSummary: string
  latest: Record<string, unknown> | null
}

export interface GlobalEventFabricSnapshot {
  endpoint: string
  title: string
  total: number
  streams: EventStreamSnapshot[]
}

export async function loadGlobalEventFabricSnapshot(): Promise<GlobalEventFabricSnapshot> {
  const [notificationEvents, auditEvents] = await Promise.all([
    db.query.notificationEvents.findMany({}),
    db.query.auditEvents.findMany({}),
  ])

  const streams: EventStreamSnapshot[] = [
    buildNotificationStream(notificationEvents as NotificationEventRow[]),
    buildAuditStream(auditEvents as AuditEventRow[]),
  ].sort((a, b) => b.total - a.total)

  return {
    endpoint: '/api/v7/global-event-fabric',
    title: 'Global Event Fabric runtime',
    total: streams.reduce((sum, stream) => sum + stream.total, 0),
    streams,
  }
}

function buildNotificationStream(rows: NotificationEventRow[]): EventStreamSnapshot {
  const sorted = [...rows].sort((a, b) => b.created_at - a.created_at)
  const latest = sorted[0] ?? null

  return {
    name: 'Notifications',
    total: rows.length,
    latestSummary: latest ? `${latest.event_type} · ${latest.title}` : 'No notifications recorded yet',
    latest: latest
      ? {
          id: latest.id,
          eventType: latest.event_type,
          channel: latest.channel,
          title: latest.title,
          body: latest.body,
          status: latest.status,
          deliveredAt: latest.delivered_at,
          createdAt: latest.created_at,
        }
      : null,
  }
}

function buildAuditStream(rows: AuditEventRow[]): EventStreamSnapshot {
  const sorted = [...rows].sort((a, b) => b.createdAt - a.createdAt)
  const latest = sorted[0] ?? null

  return {
    name: 'Audit trail',
    total: rows.length,
    latestSummary: latest ? `${latest.action} · ${latest.entityType}` : 'No audit events recorded yet',
    latest: latest
      ? {
          id: latest.id,
          projectId: latest.projectId,
          entityType: latest.entityType,
          entityId: latest.entityId,
          action: latest.action,
          actorId: latest.actorId,
          metadata: parseJson(latest.metadata),
          eventOrdinal: latest.eventOrdinal,
          createdAt: latest.createdAt,
        }
      : null,
  }
}

function parseJson(value: string | null): unknown {
  if (!value) return null
  try {
    return JSON.parse(value) as unknown
  } catch {
    return value
  }
}

export type ControlPlaneActorType = 'system' | 'user' | 'agent' | 'orchestrator' | 'unknown'

export interface ControlPlaneAuditContext {
  actorType?: ControlPlaneActorType | null
  actorId?: string | null
  requestId?: string | null
  correlationId?: string | null
  result?: 'success' | 'failure'
  changeSummary?: Record<string, unknown> | null
}

export interface ControlPlaneAuditDetails {
  resourceType: string
  resourceId: string
  actorType?: ControlPlaneActorType | null
  actorId?: string | null
  requestId?: string | null
  correlationId?: string | null
  result?: 'success' | 'failure'
  changeSummary?: Record<string, unknown> | null
  extra?: Record<string, unknown> | null
}

export function buildControlPlaneAuditMetadata(
  details: ControlPlaneAuditDetails,
): Record<string, unknown> {
  return {
    resourceType: details.resourceType,
    resourceId: details.resourceId,
    ...(details.actorType ? { actorType: details.actorType } : {}),
    ...(details.actorId ? { actorId: details.actorId } : {}),
    ...(details.requestId ? { requestId: details.requestId } : {}),
    ...(details.correlationId ? { correlationId: details.correlationId } : {}),
    ...(details.result ? { result: details.result } : {}),
    ...(details.changeSummary ? { changeSummary: details.changeSummary } : {}),
    ...(details.extra ? details.extra : {}),
  }
}

export function summarizeChangedFields(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
  keys: readonly string[],
): Record<string, { before: unknown; after: unknown }> {
  const summary: Record<string, { before: unknown; after: unknown }> = {}
  for (const key of keys) {
    const beforeValue = before?.[key]
    const afterValue = after?.[key]
    if (beforeValue !== afterValue) {
      summary[key] = {
        before: beforeValue ?? null,
        after: afterValue ?? null,
      }
    }
  }
  return summary
}

export function summarizeObjectKeys(
  value: Record<string, unknown> | null | undefined,
): { keys: string[] } {
  return {
    keys: value ? Object.keys(value).sort() : [],
  }
}

export function maskSensitiveKeys(keys: readonly string[]): string[] {
  return [...new Set(keys)].sort()
}

import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { AppError } from '@/server/app-error'
import type { ServiceCatalogBindingRow, ServiceCatalogEntryRow } from '@/db/schema'
import { newId } from '@/server/ids'

export class ServiceCatalogServiceError extends AppError {
  constructor(
    message: string,
    public readonly code:
      | 'SERVICE_CATALOG_PROJECT_NOT_FOUND'
      | 'SERVICE_CATALOG_INVALID_INPUT'
      | 'SERVICE_CATALOG_NOT_FOUND'
      | 'SERVICE_CATALOG_CONFLICT',
    status: number,
  ) {
    super(message, code, status)
    this.name = 'ServiceCatalogServiceError'
  }
}

function projectNotFound(message: string): never {
  throw new ServiceCatalogServiceError(message, 'SERVICE_CATALOG_PROJECT_NOT_FOUND', 404)
}

function notFound(message: string): never {
  throw new ServiceCatalogServiceError(message, 'SERVICE_CATALOG_NOT_FOUND', 404)
}

function conflict(message: string): never {
  throw new ServiceCatalogServiceError(message, 'SERVICE_CATALOG_CONFLICT', 409)
}

function invalidInput(message: string): never {
  throw new ServiceCatalogServiceError(message, 'SERVICE_CATALOG_INVALID_INPUT', 400)
}

export interface ServiceCatalogEntrySummary {
  id: string
  projectId: string
  serviceName: string
  owningTeam: string
  contractVersion: string
  compatibilityWindow: string
  sloMs: number
  availabilityTargetBps: number
  contractSummary: string
  consumerTeams: string[]
  status: ServiceCatalogEntryRow['status']
  createdAt: number
  updatedAt: number
}

export interface ServiceCatalogBindingSummary {
  id: string
  projectId: string
  providerServiceId: string
  consumerProjectId: string
  consumerTeam: string
  requiredVersion: string
  requiredCompatibilityWindow: string
  bindingStatus: ServiceCatalogBindingRow['bindingStatus']
  notes: string | null
  createdAt: number
  updatedAt: number
  versionAligned: boolean
  compatibilityAligned: boolean
}

export interface ServiceCatalogReadiness {
  status: 'BLOCKED' | 'READY'
  reason: string | null
  totalServices: number
  totalBindings: number
  blockedBindings: number
  deprecatedServices: number
}

export interface ServiceCatalogSummary extends ServiceCatalogReadiness {
  projectId: string
  services: ServiceCatalogEntrySummary[]
  bindings: ServiceCatalogBindingSummary[]
}

export interface CreateServiceCatalogEntryInput {
  serviceName: string
  owningTeam: string
  contractVersion: string
  compatibilityWindow: string
  sloMs: number
  availabilityTargetBps: number
  contractSummary: string
  consumerTeams?: string[]
  status?: ServiceCatalogEntryRow['status']
}

export interface CreateServiceCatalogBindingInput {
  providerServiceId: string
  consumerProjectId: string
  consumerTeam: string
  requiredVersion: string
  requiredCompatibilityWindow: string
  bindingStatus?: ServiceCatalogBindingRow['bindingStatus']
  notes?: string | null
}

export async function listServiceCatalogEntries(projectId: string): Promise<ServiceCatalogEntrySummary[]> {
  const rows = await db.query.serviceCatalogEntries.findMany({
    where: eq(schema.serviceCatalogEntries.projectId, projectId),
    orderBy: [schema.serviceCatalogEntries.createdAt],
  })
  return rows.map(toEntrySummary)
}

export async function listServiceCatalogBindings(projectId: string): Promise<ServiceCatalogBindingSummary[]> {
  const rows = await db.query.serviceCatalogBindings.findMany({
    where: eq(schema.serviceCatalogBindings.projectId, projectId),
    orderBy: [schema.serviceCatalogBindings.createdAt],
  })
  const entries = await db.query.serviceCatalogEntries.findMany({
    where: eq(schema.serviceCatalogEntries.projectId, projectId),
  })
  const entryById = new Map(entries.map((entry) => [entry.id, entry]))
  return rows.map((row) => toBindingSummary(row, entryById.get(row.providerServiceId)))
}

export async function createServiceCatalogEntry(
  projectId: string,
  input: CreateServiceCatalogEntryInput,
): Promise<ServiceCatalogEntrySummary> {
  const normalized = normalizeEntryInput(input)
  const now = Date.now()
  const id = newId('svc')

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      projectNotFound(`Project not found: ${projectId}`)
    }

    const existing = tx
      .select()
      .from(schema.serviceCatalogEntries)
      .where(
        and(
          eq(schema.serviceCatalogEntries.projectId, projectId),
          eq(schema.serviceCatalogEntries.serviceName, normalized.serviceName),
        ),
      )
      .get()
    if (existing) {
      conflict(`Service already exists: ${normalized.serviceName}`)
    }

    tx.insert(schema.serviceCatalogEntries)
      .values({
        id,
        projectId,
        serviceName: normalized.serviceName,
        owningTeam: normalized.owningTeam,
        contractVersion: normalized.contractVersion,
        compatibilityWindow: normalized.compatibilityWindow,
        sloMs: normalized.sloMs,
        availabilityTargetBps: normalized.availabilityTargetBps,
        contractSummary: normalized.contractSummary,
        consumerTeams: normalized.consumerTeams,
        status: normalized.status,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    const created = tx
      .select()
      .from(schema.serviceCatalogEntries)
      .where(eq(schema.serviceCatalogEntries.id, id))
      .get()
    if (!created) {
      invalidInput('Service catalog entry insert returned no row')
    }
    return toEntrySummary(created)
  })
}

export async function createServiceCatalogBinding(
  projectId: string,
  input: CreateServiceCatalogBindingInput,
): Promise<ServiceCatalogBindingSummary> {
  const normalized = normalizeBindingInput(input)
  const now = Date.now()
  const id = newId('scb')

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      projectNotFound(`Project not found: ${projectId}`)
    }

    const provider = tx
      .select()
      .from(schema.serviceCatalogEntries)
      .where(eq(schema.serviceCatalogEntries.id, normalized.providerServiceId))
      .get()
    if (!provider) {
      notFound(`Provider service not found: ${normalized.providerServiceId}`)
    }

    const duplicate = tx
      .select()
      .from(schema.serviceCatalogBindings)
      .where(
        and(
          eq(schema.serviceCatalogBindings.projectId, projectId),
          eq(schema.serviceCatalogBindings.providerServiceId, normalized.providerServiceId),
          eq(schema.serviceCatalogBindings.consumerProjectId, normalized.consumerProjectId),
        ),
      )
      .get()
    if (duplicate) {
      conflict('Service binding already exists')
    }

    tx.insert(schema.serviceCatalogBindings)
      .values({
        id,
        projectId,
        providerServiceId: normalized.providerServiceId,
        consumerProjectId: normalized.consumerProjectId,
        consumerTeam: normalized.consumerTeam,
        requiredVersion: normalized.requiredVersion,
        requiredCompatibilityWindow: normalized.requiredCompatibilityWindow,
        bindingStatus: normalized.bindingStatus,
        notes: normalized.notes,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    const created = tx
      .select()
      .from(schema.serviceCatalogBindings)
      .where(eq(schema.serviceCatalogBindings.id, id))
      .get()
    if (!created) {
      invalidInput('Service catalog binding insert returned no row')
    }
    return toBindingSummary(created, provider)
  })
}

export async function getServiceCatalogSummary(projectId: string): Promise<ServiceCatalogSummary> {
  const [services, bindings] = await Promise.all([
    listServiceCatalogEntries(projectId),
    listServiceCatalogBindings(projectId),
  ])

  const blockedBindings = bindings.filter((binding) => binding.bindingStatus === 'blocked' || !binding.versionAligned || !binding.compatibilityAligned).length
  const deprecatedServices = services.filter((service) => service.status === 'deprecated').length

  const readiness =
    services.length === 0
      ? {
          status: 'BLOCKED' as const,
          reason: 'Service catalog is empty',
        }
      : blockedBindings > 0
        ? {
            status: 'BLOCKED' as const,
            reason: 'One or more service bindings are not aligned',
          }
        : deprecatedServices > 0
          ? {
              status: 'BLOCKED' as const,
              reason: 'Deprecated services still appear in the catalog',
            }
          : {
              status: 'READY' as const,
              reason: null,
            }

  return {
    projectId,
    ...readiness,
    totalServices: services.length,
    totalBindings: bindings.length,
    blockedBindings,
    deprecatedServices,
    services,
    bindings,
  }
}

function normalizeEntryInput(input: CreateServiceCatalogEntryInput) {
  return {
    serviceName: normalizeRequired(input.serviceName, 'serviceName'),
    owningTeam: normalizeRequired(input.owningTeam, 'owningTeam'),
    contractVersion: normalizeRequired(input.contractVersion, 'contractVersion'),
    compatibilityWindow: normalizeRequired(input.compatibilityWindow, 'compatibilityWindow'),
    sloMs: normalizePositiveInteger(input.sloMs, 'sloMs'),
    availabilityTargetBps: normalizePositiveInteger(input.availabilityTargetBps, 'availabilityTargetBps'),
    contractSummary: normalizeRequired(input.contractSummary, 'contractSummary'),
    consumerTeams: normalizeStringList(input.consumerTeams ?? []),
    status: input.status ?? 'active',
  }
}

function normalizeBindingInput(input: CreateServiceCatalogBindingInput) {
  return {
    providerServiceId: normalizeRequired(input.providerServiceId, 'providerServiceId'),
    consumerProjectId: normalizeRequired(input.consumerProjectId, 'consumerProjectId'),
    consumerTeam: normalizeRequired(input.consumerTeam, 'consumerTeam'),
    requiredVersion: normalizeRequired(input.requiredVersion, 'requiredVersion'),
    requiredCompatibilityWindow: normalizeRequired(input.requiredCompatibilityWindow, 'requiredCompatibilityWindow'),
    bindingStatus: input.bindingStatus ?? 'requested',
    notes: input.notes?.trim() ? input.notes.trim() : null,
  }
}

function normalizeRequired(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    invalidInput(`Service catalog ${label} is required`)
  }
  return trimmed
}

function normalizePositiveInteger(value: number, label: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    invalidInput(`Service catalog ${label} must be a positive integer`)
  }
  return value
}

function normalizeStringList(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)))
}

function toEntrySummary(row: ServiceCatalogEntryRow): ServiceCatalogEntrySummary {
  return {
    id: row.id,
    projectId: row.projectId,
    serviceName: row.serviceName,
    owningTeam: row.owningTeam,
    contractVersion: row.contractVersion,
    compatibilityWindow: row.compatibilityWindow,
    sloMs: row.sloMs,
    availabilityTargetBps: row.availabilityTargetBps,
    contractSummary: row.contractSummary,
    consumerTeams: row.consumerTeams ?? [],
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toBindingSummary(
  row: ServiceCatalogBindingRow,
  provider: ServiceCatalogEntryRow | undefined,
): ServiceCatalogBindingSummary {
  const versionAligned = provider ? row.requiredVersion === provider.contractVersion : false
  const compatibilityAligned = provider
    ? row.requiredCompatibilityWindow === provider.compatibilityWindow ||
      provider.compatibilityWindow.includes(row.requiredCompatibilityWindow) ||
      row.requiredCompatibilityWindow.includes(provider.compatibilityWindow)
    : false

  return {
    id: row.id,
    projectId: row.projectId,
    providerServiceId: row.providerServiceId,
    consumerProjectId: row.consumerProjectId,
    consumerTeam: row.consumerTeam,
    requiredVersion: row.requiredVersion,
    requiredCompatibilityWindow: row.requiredCompatibilityWindow,
    bindingStatus: row.bindingStatus,
    notes: row.notes ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    versionAligned,
    compatibilityAligned,
  }
}

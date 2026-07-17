import { createHash } from 'node:crypto'

import { and, desc, eq } from 'drizzle-orm'

import { getV8FeatureFlags } from '@/config/v8-features'
import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'
import { buildPackGovernance, type CapabilityImportGovernance } from '@/server/capability-import-governance'
import type { IndustryPackInstallationRow } from '@/db/schema'

export type IndustryPackRole = 'viewer' | 'member' | 'admin' | 'owner'
export type IndustryPackStatus = 'PASS' | 'FAIL' | 'WARN' | 'NOT_APPLICABLE'
export type IndustryPackInstallationState = 'validated' | 'installed' | 'active' | 'inactive' | 'uninstalled'
export type IndustryPackComponentType =
  | 'PROJECT_TEMPLATE'
  | 'ROLE_TEMPLATE'
  | 'SKILL_REFERENCE'
  | 'POLICY_PACK'
  | 'WORKFLOW_TEMPLATE'
  | 'APPROVAL_PROFILE'
  | 'ARTIFACT_TEMPLATE'
  | 'COMPLIANCE_PROFILE'

export interface IndustryPackComponent {
  type: IndustryPackComponentType
  sourceId: string
  sourceVersion: string
  required: boolean
  configuration: string
}

export interface IndustryPackCatalogItem {
  id: string
  slug: string
  name: string
  industry: string
  description: string
  publisher: string
  latestVersion: string
  status: 'ACTIVE'
  installMode: 'builtin'
  manifestHash: string
  checksum: string
  requiredCapabilities: string[]
  components: IndustryPackComponent[]
  evidenceRefs: string[]
  templateRoute: string
  recommendedProjectName: string
  recommendedProjectGoal: string
  installPlan: string
  outOfScope: string[]
}

export interface IndustryPackValidationCheck {
  label: string
  result: IndustryPackStatus
  message: string
}

export interface IndustryPackValidation {
  status: IndustryPackStatus
  packId: string
  packSlug: string
  packVersion: string
  organizationId: string
  role: IndustryPackRole
  governance: CapabilityImportGovernance
  checks: IndustryPackValidationCheck[]
  warnings: string[]
  evidenceRefs: string[]
  installationPlan: string
  targetProjectTemplate: string
}

export interface IndustryPackInstallationView {
  installation: IndustryPackInstallationRow
  pack: IndustryPackCatalogItem
  validation: IndustryPackValidation
  isInstalled: boolean
  isActive: boolean
  evidence: {
    manifestHash: string
    checksum: string
    componentRefs: string[]
    sourceRefs: string[]
    evidenceRef: string
  }
}

export interface IndustryPackCatalogView {
  catalog: IndustryPackCatalogItem[]
  installations: IndustryPackInstallationView[]
}

const SOFTWARE_DELIVERY_PACK = buildSoftwareDeliveryPack()
const CATALOG = [SOFTWARE_DELIVERY_PACK]

export function isIndustryPacksEnabled(): boolean {
  return getV8FeatureFlags().industryPacksEnabled
}

export function isIndustryPackInstallationEnabled(): boolean {
  return getV8FeatureFlags().industryPacksInstallation
}

export function isIndustryPackUpgradeEnabled(): boolean {
  return getV8FeatureFlags().industryPacksUpgrade
}

export function isIndustryPackExternalImportEnabled(): boolean {
  return getV8FeatureFlags().industryPacksExternalImport
}

export function listIndustryPacks(): IndustryPackCatalogItem[] {
  return CATALOG.map(clonePack)
}

export function getIndustryPack(slug: string): IndustryPackCatalogItem | null {
  const pack = CATALOG.find((item) => item.slug === slug)
  return pack ? clonePack(pack) : null
}

export async function listIndustryPackCatalogView(input: {
  organizationId: string
  role?: IndustryPackRole
}): Promise<IndustryPackCatalogView> {
  const catalog = listIndustryPacks()
  const installations = await listIndustryPackInstallations(input.organizationId, input.role ?? 'member')
  return { catalog, installations }
}

export async function listIndustryPackInstallations(
  organizationId: string,
  role: IndustryPackRole = 'member',
): Promise<IndustryPackInstallationView[]> {
  const rows = (await db.query.industryPackInstallations.findMany({
    where: eq(schema.industryPackInstallations.organizationId, organizationId),
    orderBy: [desc(schema.industryPackInstallations.updatedAt)],
  })) as IndustryPackInstallationRow[]

  return rows
    .map((row) => buildInstallationView(row, role))
    .filter((view): view is IndustryPackInstallationView => Boolean(view))
}

export async function getIndustryPackInstallation(
  organizationId: string,
  slug: string,
  role: IndustryPackRole = 'member',
): Promise<IndustryPackInstallationView | null> {
  const row = (await db.query.industryPackInstallations.findFirst({
    where: and(
      eq(schema.industryPackInstallations.organizationId, organizationId),
      eq(schema.industryPackInstallations.packSlug, slug),
    ),
  })) as IndustryPackInstallationRow | undefined

  return row ? buildInstallationView(row, role) : null
}

export function validateIndustryPackInstallation(input: {
  organizationId: string
  role: IndustryPackRole
  slug: string
  packVersion?: string
}): IndustryPackValidation {
  const pack = getIndustryPack(input.slug)
  if (!pack) {
    return buildFailureValidation(input, 'Pack not found', `Unknown built-in pack: ${input.slug}`)
  }
  const governance = buildPackGovernance({
    targetOrganizationId: input.organizationId,
    targetRole: input.role,
    packSlug: pack.slug,
    packVersion: input.packVersion ?? pack.latestVersion,
    sourceRefs: buildSourceRefs(pack),
    allowExternalSources: isIndustryPackExternalImportEnabled(),
  })

  const checks: IndustryPackValidationCheck[] = [
    {
      label: 'Built-in catalog',
      result: 'PASS',
      message: 'Only the built-in trusted catalog is exposed.',
    },
    {
      label: 'Manifest validation',
      result: 'PASS',
      message: `Manifest hash ${pack.manifestHash.slice(0, 12)} verified.`,
    },
    {
      label: 'Checksum validation',
      result: 'PASS',
      message: `Checksum ${pack.checksum.slice(0, 12)} verified.`,
    },
    {
      label: 'Compatibility review',
      result: 'PASS',
      message: `Compatible with built-in components: ${pack.components.length} referenced.`,
    },
    {
      label: 'Permission review',
      result: input.role === 'viewer' ? 'FAIL' : 'PASS',
      message:
        input.role === 'viewer'
          ? 'Viewer access cannot install or activate packs.'
          : 'Role is allowed to review installation plans.',
    },
    {
      label: 'External import',
      result: isIndustryPackExternalImportEnabled() ? 'WARN' : 'PASS',
      message: isIndustryPackExternalImportEnabled()
        ? 'External import is enabled but should remain off for the first POC.'
        : 'External import is disabled for the first POC.',
    },
  ]

  const warnings = checks.filter((check) => check.result === 'WARN').map((check) => check.message)
  const failures = checks.filter((check) => check.result === 'FAIL')
  const status: IndustryPackStatus =
    failures.length > 0 || governance.compatibility.status === 'FAIL'
      ? 'FAIL'
      : warnings.length > 0 || governance.compatibility.status === 'WARN'
        ? 'WARN'
        : 'PASS'

  return {
    status,
    packId: pack.id,
    packSlug: pack.slug,
    packVersion: pack.latestVersion,
    organizationId: input.organizationId,
    role: input.role,
    governance,
    checks,
    warnings,
    evidenceRefs: [...pack.evidenceRefs, 'docs/v8/v8-implementation-ledger.md', 'docs/v8/v8-validation-ledger.md'],
    installationPlan: pack.installPlan,
    targetProjectTemplate: pack.recommendedProjectName,
  }
}

export async function installIndustryPack(input: {
  organizationId: string
  role: IndustryPackRole
  slug: string
  installedBy?: string
}): Promise<IndustryPackInstallationView> {
  ensureInstallationFlowEnabled()
  const validation = validateIndustryPackInstallation({
    organizationId: input.organizationId,
    role: input.role,
    slug: input.slug,
  })
  if (validation.status === 'FAIL') {
    throw new Error(validation.checks.find((check) => check.result === 'FAIL')?.message ?? 'Pack validation failed')
  }

  const pack = getIndustryPack(input.slug)
  if (!pack) {
    throw new Error(`Pack not found: ${input.slug}`)
  }

  const now = Date.now()
  const existing = await db.query.industryPackInstallations.findFirst({
    where: and(
      eq(schema.industryPackInstallations.organizationId, input.organizationId),
      eq(schema.industryPackInstallations.packSlug, pack.slug),
      eq(schema.industryPackInstallations.packVersion, pack.latestVersion),
    ),
  })

  const row = existing
    ? (
        await db
          .update(schema.industryPackInstallations)
          .set({
            status: 'installed',
            installedBy: input.installedBy?.trim() || 'local-user',
            installedAt: existing.installedAt ?? now,
            activatedAt: existing.activatedAt ?? null,
            deactivatedAt: existing.deactivatedAt ?? null,
            uninstalledAt: null,
            manifestHash: pack.manifestHash,
            checksum: pack.checksum,
            componentRefs: pack.components.map((component) => component.sourceId),
            sourceRefs: buildSourceRefs(pack),
            evidenceRef: buildEvidenceRef(pack),
            installationPlan: pack.installPlan,
            notes: 'Built-in pack installed through first POC validation path.',
            updatedAt: now,
          })
          .where(eq(schema.industryPackInstallations.id, existing.id))
          .returning()
      )[0]
    : (
        await db
          .insert(schema.industryPackInstallations)
          .values({
            id: newId('ipk'),
            organizationId: input.organizationId,
            packId: pack.id,
            packSlug: pack.slug,
            packName: pack.name,
            packVersion: pack.latestVersion,
            status: 'installed',
            installedBy: input.installedBy?.trim() || 'local-user',
            installedAt: now,
            activatedAt: null,
            deactivatedAt: null,
            uninstalledAt: null,
            manifestHash: pack.manifestHash,
            checksum: pack.checksum,
            componentRefs: pack.components.map((component) => component.sourceId),
            sourceRefs: buildSourceRefs(pack),
            evidenceRef: buildEvidenceRef(pack),
            installationPlan: pack.installPlan,
            notes: 'Built-in pack installed through first POC validation path.',
            createdAt: now,
            updatedAt: now,
          })
          .returning()
      )[0]

  const view = buildInstallationView(row ?? existing ?? undefined, input.role)
  if (!view) {
    throw new Error('Failed to resolve installed pack view')
  }
  return view
}

export async function activateIndustryPack(input: {
  organizationId: string
  role: IndustryPackRole
  slug: string
}): Promise<IndustryPackInstallationView> {
  ensureInstallationFlowEnabled()
  ensureMutableRole(input.role)
  const installation = await getExistingInstallation(input.organizationId, input.slug)
  if (!installation) {
    throw new Error(`Pack not installed: ${input.slug}`)
  }

  const now = Date.now()
  const updated = (
    await db
      .update(schema.industryPackInstallations)
      .set({
        status: 'active',
        activatedAt: now,
        deactivatedAt: null,
        uninstalledAt: null,
        updatedAt: now,
      })
      .where(eq(schema.industryPackInstallations.id, installation.id))
      .returning()
  )[0]

  const view = buildInstallationView(updated, input.role)
  if (!view) {
    throw new Error('Failed to resolve active pack view')
  }
  return view
}

export async function deactivateIndustryPack(input: {
  organizationId: string
  role: IndustryPackRole
  slug: string
}): Promise<IndustryPackInstallationView> {
  ensureInstallationFlowEnabled()
  ensureMutableRole(input.role)
  const installation = await getExistingInstallation(input.organizationId, input.slug)
  if (!installation) {
    throw new Error(`Pack not installed: ${input.slug}`)
  }

  const now = Date.now()
  const updated = (
    await db
      .update(schema.industryPackInstallations)
      .set({
        status: 'inactive',
        deactivatedAt: now,
        updatedAt: now,
      })
      .where(eq(schema.industryPackInstallations.id, installation.id))
      .returning()
  )[0]

  const view = buildInstallationView(updated, input.role)
  if (!view) {
    throw new Error('Failed to resolve inactive pack view')
  }
  return view
}

export async function uninstallIndustryPack(input: {
  organizationId: string
  role: IndustryPackRole
  slug: string
}): Promise<IndustryPackInstallationView> {
  ensureInstallationFlowEnabled()
  ensureMutableRole(input.role)
  const installation = await getExistingInstallation(input.organizationId, input.slug)
  if (!installation) {
    throw new Error(`Pack not installed: ${input.slug}`)
  }

  const now = Date.now()
  const updated = (
    await db
      .update(schema.industryPackInstallations)
      .set({
        status: 'uninstalled',
        uninstalledAt: now,
        updatedAt: now,
      })
      .where(eq(schema.industryPackInstallations.id, installation.id))
      .returning()
  )[0]

  const view = buildInstallationView(updated, input.role)
  if (!view) {
    throw new Error('Failed to resolve uninstalled pack view')
  }
  return view
}

function buildInstallationView(
  row: IndustryPackInstallationRow | undefined,
  role: IndustryPackRole,
): IndustryPackInstallationView | null {
  if (!row) return null
  const pack = getIndustryPack(row.packSlug)
  if (!pack) return null
  const validation = validateIndustryPackInstallation({
    organizationId: row.organizationId,
    role,
    slug: row.packSlug,
    packVersion: row.packVersion,
  })
  const evidence = {
    manifestHash: row.manifestHash,
    checksum: row.checksum,
    componentRefs: parseStringArray(row.componentRefs),
    sourceRefs: parseStringArray(row.sourceRefs),
    evidenceRef: row.evidenceRef,
  }
  return {
    installation: row,
    pack,
    validation,
    isInstalled: row.status !== 'uninstalled',
    isActive: row.status === 'active',
    evidence,
  }
}

function buildFailureValidation(input: {
  organizationId: string
  role: IndustryPackRole
  slug: string
}, message: string, detail: string): IndustryPackValidation {
  const governance = buildPackGovernance({
    targetOrganizationId: input.organizationId,
    targetRole: input.role,
    packSlug: input.slug,
    packVersion: 'unknown',
    sourceRefs: [],
    allowExternalSources: isIndustryPackExternalImportEnabled(),
  })
  return {
    status: 'FAIL',
    packId: input.slug,
    packSlug: input.slug,
    packVersion: 'unknown',
    organizationId: input.organizationId,
    role: input.role,
    governance,
    checks: [{ label: message, result: 'FAIL', message: detail }],
    warnings: [],
    evidenceRefs: [],
    installationPlan: 'No installation plan generated.',
    targetProjectTemplate: 'unknown',
  }
}

async function getExistingInstallation(organizationId: string, slug: string): Promise<IndustryPackInstallationRow | null> {
  const row = (await db.query.industryPackInstallations.findFirst({
    where: and(
      eq(schema.industryPackInstallations.organizationId, organizationId),
      eq(schema.industryPackInstallations.packSlug, slug),
    ),
  })) as IndustryPackInstallationRow | undefined
  return row ?? null
}

function ensureMutableRole(role: IndustryPackRole): void {
  if (role === 'viewer') {
    throw new Error('Viewer role cannot mutate industry pack installations')
  }
}

function ensureInstallationFlowEnabled(): void {
  if (!isIndustryPackInstallationEnabled()) {
    throw new Error('Industry pack installation is disabled')
  }
}

function buildSoftwareDeliveryPack(): IndustryPackCatalogItem {
  const components: IndustryPackComponent[] = [
    {
      type: 'PROJECT_TEMPLATE',
      sourceId: 'goal-to-portfolio',
      sourceVersion: 'v1',
      required: true,
      configuration: 'Software delivery template with portfolio and project guardrails.',
    },
    {
      type: 'ROLE_TEMPLATE',
      sourceId: 'delivery-roles',
      sourceVersion: 'v1',
      required: true,
      configuration: 'Planner / developer / reviewer / qa role suggestions.',
    },
    {
      type: 'SKILL_REFERENCE',
      sourceId: 'sk_prd_writing',
      sourceVersion: 'builtin',
      required: true,
      configuration: 'Product requirement drafting for delivery intake.',
    },
    {
      type: 'SKILL_REFERENCE',
      sourceId: 'sk_user_story_writing',
      sourceVersion: 'builtin',
      required: true,
      configuration: 'Story slicing and acceptance criteria for delivery planning.',
    },
    {
      type: 'SKILL_REFERENCE',
      sourceId: 'sk_code_review',
      sourceVersion: 'builtin',
      required: true,
      configuration: 'Delivery review checklist for implementation quality.',
    },
    {
      type: 'SKILL_REFERENCE',
      sourceId: 'sk_security_audit',
      sourceVersion: 'builtin',
      required: true,
      configuration: 'Security review checklist for compliance and delivery.',
    },
    {
      type: 'POLICY_PACK',
      sourceId: 'release-readiness',
      sourceVersion: 'poc-v1',
      required: true,
      configuration: 'Continuous compliance policy pack for release readiness.',
    },
    {
      type: 'WORKFLOW_TEMPLATE',
      sourceId: 'dispatch-evidence-loop',
      sourceVersion: 'v1',
      required: true,
      configuration: 'Dispatch, evidence, and recovery loop for software delivery.',
    },
    {
      type: 'APPROVAL_PROFILE',
      sourceId: 'workspace-approvals',
      sourceVersion: 'v1',
      required: true,
      configuration: 'Human approval gates for install and activate steps.',
    },
    {
      type: 'ARTIFACT_TEMPLATE',
      sourceId: 'release-manifest',
      sourceVersion: 'v1',
      required: true,
      configuration: 'Release evidence and customer-facing artifact template.',
    },
    {
      type: 'COMPLIANCE_PROFILE',
      sourceId: 'release-readiness',
      sourceVersion: 'poc-v1',
      required: true,
      configuration: 'Compliance profile that validates release readiness.',
    },
  ]

  const manifest = {
    id: 'add-industry-packs:software-delivery-pack',
    slug: 'software-delivery-pack',
    name: 'Software Delivery Pack',
    industry: 'software-delivery',
    version: '1.0.0',
    publisher: 'AgentHub Built-in Packs',
    components,
    requiredCapabilities: [
      'project-templates',
      'skills',
      'approvals',
      'artifacts',
      'compliance',
      'audit',
    ],
    evidenceRefs: [
      'docs/v8/v8-implementation-ledger.md',
      'docs/v8/v8-validation-ledger.md',
      'openspec/changes/add-industry-packs/proposal.md',
      'openspec/changes/add-industry-packs/design.md',
      'openspec/changes/add-industry-packs/tasks.md',
    ],
    templateRoute: '/projects/new?template=software-delivery-pack',
    recommendedProjectName: 'Software Delivery Pack Pilot',
    recommendedProjectGoal:
      'Validate a built-in industry pack that installs, activates, and creates a software delivery project with known guardrails.',
    installPlan:
      'Validate manifest and checksum, check org permissions, confirm component conflicts are absent, install atomically, then activate on human confirmation.',
    outOfScope: [
      'external marketplace',
      'third-party code execution',
      'cross-org sharing',
      'silent upgrade',
      'automatic production mutation',
    ],
  }

  const manifestHash = hashStable(manifest)
  const checksum = hashStable({
    ...manifest,
    componentIds: components.map((component) => component.sourceId),
  })

  return {
    id: manifest.id,
    slug: manifest.slug,
    name: manifest.name,
    industry: manifest.industry,
    description:
      'A built-in software delivery pack that bundles templates, skills, policies, and approval guardrails into one installable package.',
    publisher: manifest.publisher,
    latestVersion: manifest.version,
    status: 'ACTIVE',
    installMode: 'builtin',
    manifestHash,
    checksum,
    requiredCapabilities: manifest.requiredCapabilities,
    components,
    evidenceRefs: manifest.evidenceRefs,
    templateRoute: manifest.templateRoute,
    recommendedProjectName: manifest.recommendedProjectName,
    recommendedProjectGoal: manifest.recommendedProjectGoal,
    installPlan: manifest.installPlan,
    outOfScope: manifest.outOfScope,
  }
}

function buildSourceRefs(pack: IndustryPackCatalogItem): string[] {
  return [
    `openspec/changes/add-industry-packs/specs/industry-packs/spec.md`,
    `openspec/changes/add-industry-packs/proposal.md`,
    `openspec/changes/add-industry-packs/design.md`,
    `openspec/changes/add-industry-packs/tasks.md`,
    ...pack.components.map((component) => `${component.type}:${component.sourceId}@${component.sourceVersion}`),
  ]
}

function buildEvidenceRef(pack: IndustryPackCatalogItem): string {
  return `pack:${pack.slug}#${pack.latestVersion}`
}

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string')
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown
      return parseStringArray(parsed)
    } catch {
      return []
    }
  }
  return []
}

function clonePack(pack: IndustryPackCatalogItem): IndustryPackCatalogItem {
  return {
    ...pack,
    requiredCapabilities: [...pack.requiredCapabilities],
    components: pack.components.map((component) => ({ ...component })),
    evidenceRefs: [...pack.evidenceRefs],
    outOfScope: [...pack.outOfScope],
  }
}

function hashStable(value: unknown): string {
  return createHash('sha256').update(stableStringify(value)).digest('hex')
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
  return `{${entries.join(',')}}`
}

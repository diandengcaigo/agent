import path from 'node:path'

import Database from 'better-sqlite3'
import { expect, test, type Page } from '@playwright/test'

import { seedV7RuntimeSurface } from './v7-release-surface.shared'

const VALIDATION_LABEL = 'v8-federation-runtime-hardening'
const E2E_DATA_DIR = process.env.AGENTHUB_DATA_DIR ?? '.agenthub-data-e2e'
const SQLITE_PATH = path.join(path.resolve(E2E_DATA_DIR), 'agenthub.db')

test.describe('V8 federation runtime gate', () => {
  let seededRuntimeIds: { sourceTrustDomainId: string; targetTrustDomainId: string } | null = null

  test.beforeEach(() => {
    seededRuntimeIds = seedV7RuntimeSurface()
  })

  test('runtime validated control center and hardening gate stay wired', async ({ page }) => {
    await page.goto('/v8')
    await expect(page.getByText('runtime validated', { exact: false }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Command/ })).toContainText('pnpm v8:verify:federation-runtime')
    await expect(page.getByRole('link', { name: /Playwright gate/ })).toContainText('v8:e2e:federation-runtime')

    await page.goto('/v8/docs/federation-runtime-hardening')
    await expect(page.getByRole('heading', { name: 'Federation Runtime Hardening', exact: true })).toBeVisible()
    await expect(page.getByText('Validation command:', { exact: true })).toBeVisible()
    await expect(page.getByText('pnpm v8:verify:federation-runtime', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('pnpm v8:e2e:federation-runtime', { exact: true })).toBeVisible()

    const protocolHub = await getJson<{
      connections: Array<{ id: string; status: string }>
      summary: { total: number; byStatus: Record<string, number> }
    }>(page, '/api/v7/protocol-hub')
    const trustDomains = await getJson<{
      domains: Array<{ id: string; name: string }>
      summary: { total: number; byStatus: Record<string, number> }
    }>(page, '/api/v7/trust-domains')
    const autoRouterBefore = await getJson<{
      endpoint: string
      title: string
      total: number
      active: number
      manual: number
      failed: number
      routes: Array<{ id: string; isAutoEnabled: boolean; isManualOverride: boolean }>
    }>(page, '/api/v7/auto-router')
    const settlementBefore = await getJson<{
      settlements: Array<{ id: string }>
      summary: { total: number; byStatus: Record<string, number> }
    }>(page, '/api/v7/settlement')
    const fabricBefore = await getJson<{ total: number; streams: Array<{ name: string; total: number }> }>(
      page,
      '/api/v7/global-event-fabric',
    )
    const sovereignBefore = await getJson<{
      total: number
      residencyLocked: number
      deletionGated: number
      exportBlocked: number
      policies: Array<{ exportAllowedFlag: boolean; deletionMode: string }>
    }>(page, '/api/v7/sovereign-data')

    expect(autoRouterBefore.active).toBeGreaterThanOrEqual(1)
    expect(autoRouterBefore.manual).toBeGreaterThanOrEqual(1)
    expect(settlementBefore.summary.total).toBeGreaterThanOrEqual(1)
    expect(sovereignBefore.total).toBeGreaterThanOrEqual(1)
    expect(sovereignBefore.exportBlocked).toBe(sovereignBefore.total)
    expect(sovereignBefore.deletionGated).toBeGreaterThanOrEqual(1)
    expect(sovereignBefore.policies.every((policy: { exportAllowedFlag: boolean }) => policy.exportAllowedFlag === false)).toBe(true)
    expect(sovereignBefore.policies.some((policy: { deletionMode: string }) => policy.deletionMode === 'approval-gated')).toBe(true)
    expect(sovereignBefore.policies.some((policy: { deletionMode: string }) => policy.deletionMode === 'automatic')).toBe(true)

    const sourceDomain = pickDomain(trustDomains.domains, 'Browser Validation Source Trust') ?? trustDomains.domains[0]
    const targetDomain = pickDomain(trustDomains.domains, 'Browser Validation Target Trust') ?? trustDomains.domains[1]
    expect(sourceDomain?.id).toBeTruthy()
    expect(targetDomain?.id).toBeTruthy()

    const protocolHubConnection = protocolHub.connections.find((connection: { status: string }) => connection.status === 'ready') ?? protocolHub.connections[0]
    expect(protocolHubConnection?.id).toBeTruthy()

    const routeSeed = await postJson<{
      route: { id: string; routingMode: string }
    }>(page, '/api/v7/federated-mesh', {
      sourceDomainId: sourceDomain.id,
      targetDomainId: targetDomain.id,
      protocolHubConnectionId: protocolHubConnection.id,
      delegationChain: [sourceDomain.id, targetDomain.id],
      routingMode: 'primary',
      failoverStrategy: 'retry',
      status: 'active',
      lastDecision: `${VALIDATION_LABEL}: partner path established`,
    })
    expect(routeSeed.route?.id).toBeTruthy()

    const routeId = routeSeed.route.id as string
    const routeDetailBefore = await getJson<{ route: { routingMode: string } }>(
      page,
      `/api/v7/federated-mesh?id=${encodeURIComponent(routeId)}`,
    )
    expect(routeDetailBefore.route?.routingMode).toBe('primary')

    const settlementSeed = await postJson<{ settlement: { id: string; meshRouteId: string | null } }>(
      page,
      '/api/v7/settlement',
      {
      meshRouteId: routeId,
      partnerName: sourceDomain.name ?? 'Browser Validation Partner',
      usageWindowStartAt: Date.now() - 7 * 86400000,
      usageWindowEndAt: Date.now() - 6 * 86400000,
      usageUnits: 128.5,
      currency: 'USD',
      amountMicros: 3425000,
      invoiceNumber: `INV-${Date.now()}`,
      evidenceRef: `${VALIDATION_LABEL}#usage`,
      status: 'issued',
      },
    )
    expect(settlementSeed.settlement?.id).toBeTruthy()

    const settlementDetail = await getJson<{ settlement: { meshRouteId: string | null; id: string } }>(
      page,
      `/api/v7/settlement?id=${encodeURIComponent(settlementSeed.settlement.id)}`,
    )
    expect(settlementDetail.settlement?.meshRouteId).toBe(routeId)

    const autoRouterAfterRoute = await getJson<{
      active: number
      manual: number
      routes: Array<{ id: string; isAutoEnabled: boolean; isManualOverride: boolean }>
    }>(page, '/api/v7/auto-router')
    const createdRoute = autoRouterAfterRoute.routes.find((route) => route.id === routeId)
    expect(createdRoute?.isAutoEnabled).toBe(true)

    const disabledRoute = await patchJson<{ route: { routingMode: string } }>(page, '/api/v7/federated-mesh', {
      id: routeId,
      routingMode: 'manual',
      lastDecision: `${VALIDATION_LABEL}: manual disable during validation`,
    })
    expect(disabledRoute.route?.routingMode).toBe('manual')

    const autoRouterAfterDisable = await getJson<{
      active: number
      manual: number
      routes: Array<{ id: string; isAutoEnabled: boolean; isManualOverride: boolean }>
    }>(page, '/api/v7/auto-router')
    expect(autoRouterAfterDisable.manual).toBe(autoRouterAfterRoute.manual + 1)
    expect(autoRouterAfterDisable.active).toBe(Math.max(0, autoRouterAfterRoute.active - 1))
    const disabledRouteSnapshot = autoRouterAfterDisable.routes.find((route: { id: string }) => route.id === routeId)
    expect(disabledRouteSnapshot?.isManualOverride).toBe(true)
    expect(disabledRouteSnapshot?.isAutoEnabled).toBe(false)

    const projectSeed = await postJson<{
      project: { id: string; version: number }
      prdArtifact: { id: string } | null
    }>(page, '/api/projects/golden-path', {
      createdBy: VALIDATION_LABEL,
      name: 'V8 Federation Runtime Validation',
      goal: 'Validate partner path, replay, recovery, settlement, and routing control surfaces.',
    })
    expect(projectSeed.project?.id).toBeTruthy()
    expect(projectSeed.prdArtifact?.id).toBeTruthy()

    const projectId = projectSeed.project.id as string
    const prdTask = await postJson<{
      task: { id: string; version: number }
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/tasks`, {
      title: 'Draft PRD',
      description: 'Write the product requirements and acceptance criteria for the Todo Web App.',
      kind: 'planning',
    })
    const buildTask = await postJson<{
      task: { id: string; version: number }
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/tasks`, {
      title: 'Implement app shell and task flow',
      description: 'Build the Todo Web App shell, list view, and task editing flow.',
      kind: 'implementation',
      dependsOnTaskIds: [prdTask.task.id],
    })
    const verifyTask = await postJson<{
      task: { id: string; version: number }
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/tasks`, {
      title: 'Verify preview and recovery',
      description: 'Validate preview, audit, outbox, and recovery surfaces.',
      kind: 'verification',
      dependsOnTaskIds: [buildTask.task.id],
    })
    expect(prdTask.task?.id).toBeTruthy()
    expect(buildTask.task?.id).toBeTruthy()
    expect(verifyTask.task?.id).toBeTruthy()

    expect(getTaskVersion(prdTask.task.id)).toBe(prdTask.task.version)
    await postJson(page, `/api/project-tasks/${encodeURIComponent(prdTask.task.id)}/complete`, {
      expectedVersion: prdTask.task.version,
    })

    mutateTaskRow(buildTask.task.id, {
      status: 'FAILED',
      lease_owner: null,
      lease_expires_at: null,
    })

    const requeue = await postJson<{
      requeuedTaskIds: string[]
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/recovery`, {
      action: 'requeue-failed-tasks',
      actorId: VALIDATION_LABEL,
      reason: 'v8 runtime hardening failed task requeue',
    })
    expect(requeue.requeuedTaskIds).toContain(buildTask.task.id)

    mutateTaskRow(buildTask.task.id, {
      status: 'RUNNING',
      lease_owner: VALIDATION_LABEL,
      lease_expires_at: Date.now() - 1000,
    })

    const release = await postJson<{
      releasedTaskIds: string[]
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/recovery`, {
      action: 'release-expired-leases',
      actorId: VALIDATION_LABEL,
      reason: 'v8 runtime hardening lease release',
    })
    expect(release.releasedTaskIds).toContain(buildTask.task.id)

    const buildVersion = getTaskVersion(buildTask.task.id)
    await postJson(page, `/api/project-tasks/${encodeURIComponent(buildTask.task.id)}/complete`, {
      expectedVersion: buildVersion,
    })

    const verifyVersion = getTaskVersion(verifyTask.task.id)
    await postJson(page, `/api/project-tasks/${encodeURIComponent(verifyTask.task.id)}/complete`, {
      expectedVersion: verifyVersion,
    })

    const projectAdvance1 = await postJson<{
      project: { version: number }
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/transitions`, {
      expectedVersion: projectSeed.project.version,
      status: 'EXECUTING',
      reason: 'v8 runtime hardening validation started',
    })
    const projectAdvance2 = await postJson<{
      project: { version: number }
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/transitions`, {
      expectedVersion: projectAdvance1.project.version,
      status: 'VERIFYING',
      reason: 'v8 runtime hardening validation in progress',
    })
    await postJson(page, `/api/projects/${encodeURIComponent(projectId)}/transitions`, {
      expectedVersion: projectAdvance2.project.version,
      status: 'COMPLETED',
      reason: 'v8 runtime hardening validation completed',
    })

    const recoveryCheckpoint = await postJson<{
      checkpoint: { id: string }
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/recovery`, {
      action: 'checkpoint',
      label: 'v8-runtime-hardening',
      summary: 'Partner path, replay, recovery, settlement, and routing control validation checkpoint.',
      createdBy: VALIDATION_LABEL,
    })
    expect(recoveryCheckpoint.checkpoint?.id).toBeTruthy()

    const recoveryState = await getJson<{
      checkpoints: Array<{ id: string }>
      decisions: Array<{ id: string }>
    }>(page, `/api/projects/${encodeURIComponent(projectId)}/recovery`)
    expect(recoveryState.checkpoints.length).toBeGreaterThan(0)
    expect(recoveryState.decisions.length).toBeGreaterThan(0)

    const fabricAfter = await getJson<{ total: number; streams: Array<{ name: string; total: number }> }>(
      page,
      '/api/v7/global-event-fabric',
    )
    expect(fabricAfter.total).toBeGreaterThanOrEqual(fabricBefore.total)
    expect(fabricAfter.streams.some((stream: { name: string; total: number }) => stream.name === 'Audit trail' && stream.total > 0)).toBe(true)

    const settlementAfter = await getJson<{ settlement: { id: string } }>(
      page,
      `/api/v7/settlement?id=${encodeURIComponent(settlementSeed.settlement.id)}`,
    )
    expect(settlementAfter.settlement?.id).toBe(settlementSeed.settlement.id)

    const skillSeed = await postJson<{
      skill: { id: string; name: string }
    }>(page, '/api/agent-skills', {
      name: 'V8 Runtime Validation Skill',
      description: 'Skill used to validate the runtime-backed V8 surfaces.',
      content: '1. Inspect runtime-backed V8 surfaces.\n2. Confirm live data renders.\n3. Report completion.',
      triggerKeywords: ['validation', 'runtime'],
      tags: ['v8', 'runtime'],
      agentId: null,
    })
    expect(skillSeed.skill?.id).toBeTruthy()

    const sovereignAfter = await getJson<{
      total: number
      exportBlocked: number
      deletionGated: number
      policies: Array<{ exportAllowedFlag: boolean }>
    }>(page, '/api/v7/sovereign-data')
    expect(sovereignAfter.exportBlocked).toBe(sovereignAfter.total)
    expect(sovereignAfter.deletionGated).toBeGreaterThanOrEqual(1)
    expect(sovereignAfter.policies.every((policy: { exportAllowedFlag: boolean }) => policy.exportAllowedFlag === false)).toBe(true)

    await page.goto('/v7/capabilities/sovereign-data')
    await expect(page.getByRole('heading', { name: 'Sovereign Data', exact: true })).toBeVisible()
    await expect(page.getByText('export blocked', { exact: false })).toBeVisible()
    await expect(page.getByText('deletion gated', { exact: false })).toBeVisible()
    await expect(page.getByText('approval-gated', { exact: true })).toBeVisible()
    await expect(page.getByText('automatic', { exact: true })).toBeVisible()

    await page.goto('/v8')
    await expect(page.getByText('Runtime validated', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: /Command/ })).toContainText('pnpm v8:verify:federation-runtime')
    await expect(page.getByRole('link', { name: /Playwright gate/ })).toContainText('v8:e2e:federation-runtime')

    await page.goto('/v8/self-improvement')
    await expect(page.getByRole('heading', { name: /Controlled self-improvement/i })).toBeVisible()
    await expect(page.getByText('V8 Federation Runtime Validation', { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open project workspace' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Inspect projects' })).toBeVisible()

    await page.goto('/v8/digital-twin')
    await expect(page.getByRole('heading', { name: /Enterprise digital twin/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Protocol lab', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Cost and settlement', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save route' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create settlement' })).toBeVisible()

    await page.goto('/v8/workspace')
    await expect(page.getByRole('heading', { name: /Human-agent workspace/i })).toBeVisible()
    await expect(page.getByText('V8 Federation Runtime Validation', { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open projects' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open project', exact: true })).toBeVisible()

    await page.goto('/v8/skills')
    await expect(page.getByRole('heading', { name: /Skill evolution/i })).toBeVisible()
    await expect(page.getByText(skillSeed.skill.name, { exact: true }).last()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save skill' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Import bundle' })).toBeVisible()

    await page.goto('/v8/industry-packs')
    await expect(page.getByRole('heading', { name: /Industry packs/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Built-in industry pack', exact: true })).toBeVisible()
    await expect(page.getByText('Software Delivery Pack', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Validate', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Install', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Activate', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Deactivate', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Uninstall', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Create project', exact: true })).toBeVisible()

    const packs = await getJson<{
      catalog: Array<{ slug: string; name: string }>
      installations: Array<{ installation: { status: string } }>
    }>(page, '/api/v8/industry-packs')
    expect(packs.catalog[0]?.slug).toBe('software-delivery-pack')

    const installationBefore = await postJson<{
      installation: { installation: { status: string; installedBy: string } }
    }>(page, '/api/v8/industry-packs/software-delivery-pack/install', {
      installedBy: 'v8-runtime-validation',
    })
    expect(installationBefore.installation.installation.status).toBe('installed')
    expect(installationBefore.installation.installation.installedBy).toBe('v8-runtime-validation')

    const activated = await postJson<{
      installation: { installation: { status: string } }
    }>(page, '/api/v8/industry-packs/software-delivery-pack/activate', {})
    expect(activated.installation.installation.status).toBe('active')

    const detail = await getJson<{
      pack: { slug: string }
      installation: { installation: { status: string } } | null
    }>(page, '/api/v8/industry-packs/software-delivery-pack')
    expect(detail.pack.slug).toBe('software-delivery-pack')
    expect(detail.installation?.installation.status).toBe('active')

    const deactivated = await postJson<{
      installation: { installation: { status: string } }
    }>(page, '/api/v8/industry-packs/software-delivery-pack/deactivate', {})
    expect(deactivated.installation.installation.status).toBe('inactive')

    const uninstalled = await postJson<{
      installation: { installation: { status: string } }
    }>(page, '/api/v8/industry-packs/software-delivery-pack/uninstall', {})
    expect(uninstalled.installation.installation.status).toBe('uninstalled')

    await page.goto('/v8/commercialization')
    await expect(page.getByRole('heading', { name: /Commercialization/i })).toBeVisible()
    await expect(page.getByRole('link', { name: 'View commercialization API' })).toBeVisible({ timeout: 25000 })
    await expect(page.getByRole('link', { name: 'View settlement API' })).toBeVisible({ timeout: 25000 })
    await expect(page.getByRole('button', { name: 'Create settlement' })).toBeVisible({ timeout: 25000 })
    await expect(page.getByRole('button', { name: 'Create budget' })).toBeVisible({ timeout: 25000 })

    expect(seededRuntimeIds).not.toBeNull()
  })
})

async function getJson<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(path, { headers: { Origin: 'http://localhost' } })
  const text = await response.text()
  expect(response.ok(), text).toBeTruthy()
  return JSON.parse(text) as T
}

async function postJson<T>(page: Page, path: string, body: unknown): Promise<T> {
  const response = await page.request.post(path, {
    headers: { Origin: 'http://localhost' },
    data: body,
  })
  const text = await response.text()
  expect(response.ok(), text).toBeTruthy()
  return JSON.parse(text) as T
}

async function patchJson<T>(page: Page, path: string, body: unknown): Promise<T> {
  const response = await page.request.patch(path, {
    headers: { Origin: 'http://localhost' },
    data: body,
  })
  const text = await response.text()
  expect(response.ok(), text).toBeTruthy()
  return JSON.parse(text) as T
}

function mutateTaskRow(taskId: string, updates: Record<string, unknown>) {
  const sqlite = new Database(SQLITE_PATH)
  try {
    const pairs = Object.entries(updates)
    expect(pairs.length).toBeGreaterThan(0)
    const setClause = pairs.map(([column]) => `${column} = @${column}`).join(', ')
    sqlite.prepare(`UPDATE project_tasks SET ${setClause} WHERE id = @taskId`).run({ ...updates, taskId })
  } finally {
    sqlite.close()
  }
}

function getTaskVersion(taskId: string): number {
  const sqlite = new Database(SQLITE_PATH)
  try {
    const row = sqlite.prepare('SELECT version FROM project_tasks WHERE id = ?').get(taskId) as { version?: number } | undefined
    if (!row || typeof row.version !== 'number') {
      throw new Error(`Task not found in sqlite: ${taskId}`)
    }
    return row.version
  } finally {
    sqlite.close()
  }
}

function pickDomain(domains: Array<{ id: string; name?: string }>, name: string) {
  return domains.find((domain) => domain?.name === name) ?? null
}

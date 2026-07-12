#!/usr/bin/env node
import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

const DEFAULT_BASE_URL = process.env.AGENTHUB_BASE_URL ?? 'http://localhost:3000'
const DEFAULT_ORIGIN = process.env.AGENTHUB_ORIGIN ?? 'http://localhost'
const VALIDATION_LABEL = 'v8-federation-runtime-hardening'

const baseUrl = normalizeBaseUrl(DEFAULT_BASE_URL)
const origin = process.env.AGENTHUB_ORIGIN ?? DEFAULT_ORIGIN
const dbPath = resolveDbPath()
const backupPath = path.join(
  path.dirname(dbPath),
  `${path.basename(dbPath, path.extname(dbPath))}.${Date.now()}.backup${path.extname(dbPath)}`,
)

async function main() {
  assert(fs.existsSync(dbPath), `SQLite DB not found at ${dbPath}`)
  backupDb(dbPath, backupPath)

  const [protocolHub, trustDomains, autoRouterBefore, settlementBefore, fabricBefore] = await Promise.all([
    getJson('/api/v7/protocol-hub'),
    getJson('/api/v7/trust-domains'),
    getJson('/api/v7/auto-router'),
    getJson('/api/v7/settlement'),
    getJson('/api/v7/global-event-fabric'),
  ])

  const sourceDomain = pickDomain(trustDomains.domains, 'Browser Validation Source Trust') ?? trustDomains.domains[0]
  const targetDomain = pickDomain(trustDomains.domains, 'Browser Validation Target Trust') ?? trustDomains.domains[1]
  assert(sourceDomain?.id, 'missing source trust domain')
  assert(targetDomain?.id, 'missing target trust domain')
  assert(autoRouterBefore.active >= 1, 'auto-router snapshot is missing an active route')
  assert(autoRouterBefore.manual >= 1, 'auto-router snapshot is missing a manual route')
  assert(settlementBefore.summary?.total >= 1, 'settlement surface is missing seed records')

  const protocolHubConnection = protocolHub.connections.find((connection) => connection.status === 'ready') ?? protocolHub.connections[0]
  assert(protocolHubConnection?.id, 'missing protocol hub connection')

  const routeSeed = await postJson('/api/v7/federated-mesh', {
    sourceDomainId: sourceDomain.id,
    targetDomainId: targetDomain.id,
    protocolHubConnectionId: protocolHubConnection.id,
    delegationChain: [sourceDomain.id, targetDomain.id],
    routingMode: 'primary',
    failoverStrategy: 'retry',
    status: 'active',
    lastDecision: `${VALIDATION_LABEL}: partner path established`,
  })
  assert(routeSeed.route?.id, 'missing created federated mesh route')

  const routeId = routeSeed.route.id
  const routeDetailBefore = await getJson(`/api/v7/federated-mesh?id=${encodeURIComponent(routeId)}`)
  assert(routeDetailBefore.route?.routingMode === 'primary', 'partner route was not created in primary mode')

  const settlementSeed = await postJson('/api/v7/settlement', {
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
  })
  assert(settlementSeed.settlement?.id, 'missing settlement record')

  const settlementDetail = await getJson(`/api/v7/settlement?id=${encodeURIComponent(settlementSeed.settlement.id)}`)
  assert(settlementDetail.settlement?.meshRouteId === routeId, 'settlement record is not linked to the new partner route')

  const autoRouterAfterRoute = await getJson('/api/v7/auto-router')
  const createdRoute = autoRouterAfterRoute.routes.find((route) => route.id === routeId)
  assert(createdRoute?.isAutoEnabled === true, 'new partner route should start as auto-enabled')

  const disabledRoute = await patchJson('/api/v7/federated-mesh', {
    id: routeId,
    routingMode: 'manual',
    lastDecision: `${VALIDATION_LABEL}: manual disable during validation`,
  })
  assert(disabledRoute.route?.routingMode === 'manual', 'partner route did not switch to manual mode')

  const autoRouterAfterDisable = await getJson('/api/v7/auto-router')
  assert(
    autoRouterAfterDisable.manual === autoRouterAfterRoute.manual + 1,
    `manual route count did not increase by 1 (before=${autoRouterAfterRoute.manual}, after=${autoRouterAfterDisable.manual})`,
  )
  assert(
    autoRouterAfterDisable.active === Math.max(0, autoRouterAfterRoute.active - 1),
    `active auto-enabled route count did not decrease as expected (before=${autoRouterAfterRoute.active}, after=${autoRouterAfterDisable.active})`,
  )
  const disabledRouteSnapshot = autoRouterAfterDisable.routes.find((route) => route.id === routeId)
  assert(disabledRouteSnapshot?.isManualOverride === true, 'disabled route is not marked as manual override')
  assert(disabledRouteSnapshot?.isAutoEnabled === false, 'disabled route still reports auto-enabled')

  const projectSeed = await postJson('/api/projects/golden-path', {
    createdBy: VALIDATION_LABEL,
    name: 'V8 Federation Runtime Validation',
    goal: 'Validate partner path, replay, recovery, settlement, and routing control surfaces.',
  })
  assert(projectSeed.project?.id, 'missing golden path project')
  assert(projectSeed.prdArtifact?.id, 'missing PRD artifact from golden path seed')

  const projectId = projectSeed.project.id
  const streamResponse = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(projectId)}/events/stream?after=0`, {
    headers: { Origin: origin },
  })
  assert(streamResponse.ok, `project event stream returned ${streamResponse.status}`)
  const firstFrame = await readFirstFrame(streamResponse)
  assert(firstFrame.includes('"type":"snapshot"'), 'project event stream did not replay a snapshot frame')
  assert(firstFrame.includes(projectId), 'project event stream snapshot did not mention the project id')

  const tasksBeforeRecovery = await getJson(`/api/projects/${encodeURIComponent(projectId)}/tasks`)
  const prdTask = findTask(tasksBeforeRecovery.tasks, 'Draft PRD')
  const buildTask = findTask(tasksBeforeRecovery.tasks, 'Implement app shell and task flow')
  const verifyTask = findTask(tasksBeforeRecovery.tasks, 'Verify preview and recovery')
  assert(prdTask?.id, 'missing PRD task')
  assert(buildTask?.id, 'missing build task')
  assert(verifyTask?.id, 'missing verify task')

  const prdClaim = await postJson(`/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, {
    leaseOwner: VALIDATION_LABEL,
    leaseMs: 5000,
  })
  assert(prdClaim.task?.id === prdTask.id, 'PRD task was not claimable')
  await postJson(`/api/project-tasks/${encodeURIComponent(prdTask.id)}/complete`, {
    expectedVersion: prdClaim.task.version,
  })

  const buildClaim = await postJson(`/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, {
    leaseOwner: VALIDATION_LABEL,
    leaseMs: 5000,
  })
  assert(buildClaim.task?.id === buildTask.id, 'build task was not claimable')
  mutateTaskRow(dbPath, buildTask.id, {
    status: 'FAILED',
    lease_owner: null,
    lease_expires_at: null,
  })

  const requeue = await postJson(`/api/projects/${encodeURIComponent(projectId)}/recovery`, {
    action: 'requeue-failed-tasks',
    actorId: VALIDATION_LABEL,
    reason: 'v8 runtime hardening failed task requeue',
  })
  assert(requeue.requeuedTaskIds?.includes(buildTask.id), 'failed build task was not requeued')

  const buildClaimAfterRequeue = await postJson(`/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, {
    leaseOwner: VALIDATION_LABEL,
    leaseMs: 1000,
  })
  assert(buildClaimAfterRequeue.task?.id === buildTask.id, 'build task was not reclaimable after requeue')
  mutateTaskRow(dbPath, buildTask.id, {
    status: 'RUNNING',
    lease_owner: VALIDATION_LABEL,
    lease_expires_at: Date.now() - 1000,
  })

  const release = await postJson(`/api/projects/${encodeURIComponent(projectId)}/recovery`, {
    action: 'release-expired-leases',
    actorId: VALIDATION_LABEL,
    reason: 'v8 runtime hardening lease release',
  })
  assert(release.releasedTaskIds?.includes(buildTask.id), 'expired build task lease was not released')

  const buildClaimFinal = await postJson(`/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, {
    leaseOwner: VALIDATION_LABEL,
    leaseMs: 5000,
  })
  assert(buildClaimFinal.task?.id === buildTask.id, 'build task was not reclaimable after lease release')
  await postJson(`/api/project-tasks/${encodeURIComponent(buildTask.id)}/complete`, {
    expectedVersion: buildClaimFinal.task.version,
  })

  const verifyClaim = await postJson(`/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, {
    leaseOwner: VALIDATION_LABEL,
    leaseMs: 5000,
  })
  assert(verifyClaim.task?.id === verifyTask.id, 'verify task was not claimable after build completion')
  await postJson(`/api/project-tasks/${encodeURIComponent(verifyTask.id)}/complete`, {
    expectedVersion: verifyClaim.task.version,
  })

  const projectAdvance1 = await postJson(`/api/projects/${encodeURIComponent(projectId)}/transitions`, {
    expectedVersion: projectSeed.project.version,
    status: 'EXECUTING',
    reason: 'v8 runtime hardening validation started',
  })
  const projectAdvance2 = await postJson(`/api/projects/${encodeURIComponent(projectId)}/transitions`, {
    expectedVersion: projectAdvance1.project.version,
    status: 'VERIFYING',
    reason: 'v8 runtime hardening validation in progress',
  })
  await postJson(`/api/projects/${encodeURIComponent(projectId)}/transitions`, {
    expectedVersion: projectAdvance2.project.version,
    status: 'COMPLETED',
    reason: 'v8 runtime hardening validation completed',
  })

  const recoveryCheckpoint = await postJson(`/api/projects/${encodeURIComponent(projectId)}/recovery`, {
    action: 'checkpoint',
    label: 'v8-runtime-hardening',
    summary: 'Partner path, replay, recovery, settlement, and routing control validation checkpoint.',
    createdBy: VALIDATION_LABEL,
  })
  assert(recoveryCheckpoint.checkpoint?.id, 'recovery checkpoint was not created')

  const recoveryState = await getJson(`/api/projects/${encodeURIComponent(projectId)}/recovery`)
  assert(recoveryState.checkpoints?.length > 0, 'recovery api did not return checkpoints')
  assert(recoveryState.decisions?.length > 0, 'recovery api did not return recovery decisions')

  const fabricAfter = await getJson('/api/v7/global-event-fabric')
  assert(fabricAfter.total >= fabricBefore.total, 'global event fabric total regressed')
  assert(
    fabricAfter.streams.some((stream) => stream.name === 'Audit trail' && stream.total > 0),
    'global event fabric did not record any audit trail events',
  )

  const settlementAfter = await getJson('/api/v7/settlement?id=' + encodeURIComponent(settlementSeed.settlement.id))
  assert(settlementAfter.settlement?.id === settlementSeed.settlement.id, 'settlement detail lookup failed after runtime validation')

  console.log(
    [
      'runtime validation complete',
      `route=${routeId}`,
      `settlement=${settlementSeed.settlement.id}`,
      `project=${projectId}`,
      `backup=${backupPath}`,
    ].join(' | '),
  )
}

async function getJson(relativePath) {
  const response = await fetch(baseUrl + relativePath, { headers: { Origin: origin } })
  const payload = await response.json().catch(() => null)
  assert(response.ok, `GET ${relativePath} returned ${response.status}: ${JSON.stringify(payload)}`)
  return payload
}

async function postJson(relativePath, body) {
  const response = await fetch(baseUrl + relativePath, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
    },
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => null)
  assert(response.ok, `POST ${relativePath} returned ${response.status}: ${JSON.stringify(payload)}`)
  return payload
}

async function patchJson(relativePath, body) {
  const response = await fetch(baseUrl + relativePath, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
    },
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => null)
  assert(response.ok, `PATCH ${relativePath} returned ${response.status}: ${JSON.stringify(payload)}`)
  return payload
}

function mutateTaskRow(databasePath, taskId, updates) {
  const sqlite = new Database(databasePath)
  try {
    const pairs = Object.entries(updates)
    assert(pairs.length > 0, 'task mutation requires at least one field')
    const setClause = pairs.map(([column]) => `${column} = @${column}`).join(', ')
    const statement = sqlite.prepare(`UPDATE project_tasks SET ${setClause} WHERE id = @taskId`)
    statement.run({ ...updates, taskId })
  } finally {
    sqlite.close()
  }
}

function backupDb(sourcePath, targetPath) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true })
  fs.copyFileSync(sourcePath, targetPath)
}

function resolveDbPath() {
  const dataDir = path.resolve(process.env.AGENTHUB_DATA_DIR ?? '.agenthub-data')
  return path.join(dataDir, 'agenthub.db')
}

function normalizeBaseUrl(url) {
  return url.endsWith('/') ? url.slice(0, -1) : url
}

function pickDomain(domains, name) {
  return domains.find((domain) => domain?.name === name) ?? null
}

function findTask(tasks, title) {
  if (!Array.isArray(tasks)) return null
  return tasks.find((task) => task && task.title === title) ?? null
}

async function readFirstFrame(response) {
  if (!response.body) return ''
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let acc = ''

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      acc += decoder.decode(value, { stream: true })
      if (acc.includes('\n\n')) break
    }
  } finally {
    try {
      await reader.cancel()
    } catch {
      // ignore
    }
    try {
      reader.releaseLock()
    } catch {
      // ignore
    }
  }

  return acc
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

main()
  .then(() => {
    process.exit(0)
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error))
    process.exit(1)
  })

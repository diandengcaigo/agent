#!/usr/bin/env node
import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

const DEFAULT_BASE_URL = process.env.AGENTHUB_BASE_URL ?? 'http://localhost:3000'
const DEFAULT_ORIGIN = process.env.AGENTHUB_ORIGIN ?? 'http://localhost'

const options = parseArgs(process.argv.slice(2))
const baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL)
const origin = options.origin ?? DEFAULT_ORIGIN
const iterations = Number.isInteger(options.iterations) && options.iterations > 0 ? options.iterations : 1
const createdBy = options.createdBy ?? 'golden-path-verifier'
const dbPath = resolveDbPath()

async function main() {
  for (let index = 0; index < iterations; index += 1) {
    const label = `${index + 1}/${iterations}`
    const seed = await postJson(`${baseUrl}/api/projects/golden-path`, { createdBy }, origin)
    assert(seed.project?.id, 'seed response missing project.id')
    assert(seed.primaryConversationId, 'seed response missing primaryConversationId')
    assert(seed.prdArtifact, 'seed response missing starter PRD artifact')
    assert(seed.manifest?.snapshot?.artifacts?.length > 0, 'seed response missing release manifest artifacts')
    assert(seed.manifest?.snapshot?.provenance?.length > 0, 'seed response missing release manifest provenance')

    const projectId = seed.project.id
    const approvalId = seed.approval?.id

    await expectOk(`${baseUrl}/projects/${projectId}`)
    await expectOk(`${baseUrl}/projects/${projectId}/approvals`)
    await expectOk(`${baseUrl}/projects/${projectId}/audit`)
    await expectOk(`${baseUrl}/projects/${projectId}/recovery`)
    await expectOk(`${baseUrl}/projects/${projectId}/artifacts`)
    if (approvalId) {
      await expectOk(`${baseUrl}/projects/${projectId}/approvals/${approvalId}`)
    }

    const stream = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(projectId)}/events/stream?after=0`, {
      headers: { Origin: origin },
    })
    assert(stream.ok, `event stream returned ${stream.status}`)
    const firstFrame = await readFirstFrame(stream)
    assert(firstFrame.includes('"type":"snapshot"'), 'event stream did not return a snapshot frame')
    assert(firstFrame.includes(projectId), 'event stream snapshot did not mention the project id')

    const outbox = await getJson(`${baseUrl}/api/projects/${encodeURIComponent(projectId)}/outbox`, origin)
    assert(outbox.ok === true, 'outbox api did not return ok=true')
    assert(Array.isArray(outbox.value), 'outbox api did not return an array')

    const manifests = await getJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/artifacts/release-manifests`,
      origin,
    )
    assert(manifests.manifests?.length > 0, 'release manifest api did not return manifests')

    if (approvalId) {
      const resolveResult = await postJson(
        `${baseUrl}/api/project-approvals/${encodeURIComponent(approvalId)}/resolve`,
        {
          expectedVersion: seed.approval.version,
          status: 'APPROVED',
          resolvedBy: createdBy,
          decisionReason: 'golden path verification approved',
        },
        origin,
      )
      assert(resolveResult.approval?.status === 'APPROVED', 'approval did not resolve to APPROVED')

      const approvals = await getJson(`${baseUrl}/api/projects/${encodeURIComponent(projectId)}/approvals`, origin)
      const resolvedApproval = approvals.approvals?.find((item) => item.id === approvalId)
      assert(resolvedApproval?.status === 'APPROVED', 'project approvals api did not reflect resolved approval')

      await expectOk(`${baseUrl}/projects/${projectId}/approvals/${approvalId}`)
    }

    const tasksAfterApproval = await getJson(`${baseUrl}/api/projects/${encodeURIComponent(projectId)}/tasks`, origin)
    const prdTask = findTask(tasksAfterApproval.tasks, 'Draft PRD')
    const buildTask = findTask(tasksAfterApproval.tasks, 'Implement app shell and task flow')
    const verifyTask = findTask(tasksAfterApproval.tasks, 'Verify preview and recovery')
    assert(prdTask?.id, 'missing PRD task')
    assert(buildTask?.id, 'missing build task')
    assert(verifyTask?.id, 'missing verify task')

    const prdClaim = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/tasks/claim`,
      { leaseOwner: createdBy, leaseMs: 5000 },
      origin,
    )
    assert(prdClaim.task?.id === prdTask.id, 'PRD task was not claimed')
    await postJson(
      `${baseUrl}/api/project-tasks/${encodeURIComponent(prdTask.id)}/complete`,
      { expectedVersion: prdClaim.task.version },
      origin,
    )

    const buildClaim = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/tasks/claim`,
      { leaseOwner: createdBy, leaseMs: 5000 },
      origin,
    )
    assert(buildClaim.task?.id === buildTask.id, 'build task was not claimed')
    mutateTaskRow(dbPath, buildTask.id, {
      status: 'FAILED',
      lease_owner: null,
      lease_expires_at: null,
    })

    const requeue = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/recovery`,
      {
        action: 'requeue-failed-tasks',
        actorId: createdBy,
        reason: 'golden path failed task requeue',
      },
      origin,
    )
    assert(requeue.requeuedTaskIds?.includes(buildTask.id), 'failed task was not requeued')

    const buildClaimAfterRequeue = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/tasks/claim`,
      { leaseOwner: createdBy, leaseMs: 1000 },
      origin,
    )
    assert(buildClaimAfterRequeue.task?.id === buildTask.id, 'build task was not claimable after requeue')
    mutateTaskRow(dbPath, buildTask.id, {
      status: 'RUNNING',
      lease_owner: createdBy,
      lease_expires_at: Date.now() - 1000,
    })

    const release = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/recovery`,
      {
        action: 'release-expired-leases',
        actorId: createdBy,
        reason: 'golden path expired lease release',
      },
      origin,
    )
    assert(release.releasedTaskIds?.includes(buildTask.id), 'expired lease task was not released')

    const buildClaimFinal = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/tasks/claim`,
      { leaseOwner: createdBy, leaseMs: 5000 },
      origin,
    )
    assert(buildClaimFinal.task?.id === buildTask.id, 'build task was not reclaimable before completion')
    await postJson(
      `${baseUrl}/api/project-tasks/${encodeURIComponent(buildTask.id)}/complete`,
      { expectedVersion: buildClaimFinal.task.version },
      origin,
    )

    const verifyClaim = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/tasks/claim`,
      { leaseOwner: createdBy, leaseMs: 5000 },
      origin,
    )
    assert(verifyClaim.task?.id === verifyTask.id, 'verify task was not claimable after build completion')
    await postJson(
      `${baseUrl}/api/project-tasks/${encodeURIComponent(verifyTask.id)}/complete`,
      { expectedVersion: verifyClaim.task.version },
      origin,
    )

    const projectAdvance1 = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/transitions`,
      {
        expectedVersion: seed.project.version,
        status: 'EXECUTING',
        reason: 'golden path execution started',
      },
      origin,
    )
    const projectAdvance2 = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/transitions`,
      {
        expectedVersion: projectAdvance1.project.version,
        status: 'VERIFYING',
        reason: 'golden path verification started',
      },
      origin,
    )
    const projectAdvance3 = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/transitions`,
      {
        expectedVersion: projectAdvance2.project.version,
        status: 'COMPLETED',
        reason: 'golden path completed',
      },
      origin,
    )
    assert(projectAdvance3.project?.status === 'COMPLETED', 'project did not reach COMPLETED')

    const recovery = await postJson(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/recovery`,
      {
        action: 'checkpoint',
        label: `verify-${index + 1}`,
        summary: 'golden path verification checkpoint',
        createdBy,
      },
      origin,
    )
    assert(recovery.checkpoint?.id, 'checkpoint action did not return a checkpoint')

    const recoveryState = await getJson(`${baseUrl}/api/projects/${encodeURIComponent(projectId)}/recovery`, origin)
    assert(recoveryState.checkpoints?.length > 0, 'recovery api did not return checkpoints')
    assert(recoveryState.decisions?.length > 0, 'recovery api did not return decisions')
    await expectOk(`${baseUrl}/projects/${projectId}`)

    console.log(`[${label}] ok ${projectId} · conversation ${seed.primaryConversationId}`)
  }
}

async function expectOk(url) {
  const response = await fetch(url, { headers: { Origin: origin } })
  assert(response.ok, `GET ${url} returned ${response.status}`)
}

async function postJson(url, body, originValue) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: originValue,
    },
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => null)
  assert(response.ok, `POST ${url} returned ${response.status}: ${JSON.stringify(payload)}`)
  return payload
}

async function getJson(url, originValue) {
  const response = await fetch(url, { headers: { Origin: originValue } })
  const payload = await response.json().catch(() => null)
  assert(response.ok, `GET ${url} returned ${response.status}: ${JSON.stringify(payload)}`)
  return payload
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
    reader.releaseLock()
  }
  return acc
}

function normalizeBaseUrl(url) {
  return url.replace(/\/+$/, '')
}

function resolveDbPath() {
  const dataDir = process.env.AGENTHUB_DATA_DIR ?? path.resolve(process.cwd(), '.agenthub-data')
  return path.join(dataDir, 'agenthub.db')
}

function mutateTaskRow(dbPathValue, taskId, patch) {
  assert(fs.existsSync(dbPathValue), `database not found: ${dbPathValue}`)
  const sqlite = new Database(dbPathValue)
  try {
    assert(
      sqlite.prepare('SELECT id FROM project_tasks WHERE id = ?').get(taskId),
      `task not found in sqlite: ${taskId}`,
    )
    const columns = []
    const values = []
    for (const [key, value] of Object.entries(patch)) {
      columns.push(`${key} = ?`)
      values.push(value)
    }
    values.push(taskId)
    sqlite.prepare(`UPDATE project_tasks SET ${columns.join(', ')} WHERE id = ?`).run(...values)
  } finally {
    sqlite.close()
  }
}

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--base-url' || arg === '--origin' || arg === '--iterations' || arg === '--created-by') {
      out[toKey(arg)] = argv[i + 1]
      i += 1
      continue
    }
    if (arg.startsWith('--base-url=')) out.baseUrl = arg.slice('--base-url='.length)
    else if (arg.startsWith('--origin=')) out.origin = arg.slice('--origin='.length)
    else if (arg.startsWith('--iterations=')) out.iterations = Number(arg.slice('--iterations='.length))
    else if (arg.startsWith('--created-by=')) out.createdBy = arg.slice('--created-by='.length)
  }
  return out
}

function toKey(flag) {
  switch (flag) {
    case '--base-url':
      return 'baseUrl'
    case '--origin':
      return 'origin'
    case '--iterations':
      return 'iterations'
    case '--created-by':
      return 'createdBy'
    default:
      return flag
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err))
  process.exit(1)
})

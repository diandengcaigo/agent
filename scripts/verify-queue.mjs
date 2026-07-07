/**
 * verify-queue.mjs
 *
 * Verification script for BullMQ queue infrastructure.
 *
 * Steps:
 *  1. Connect to Redis
 *  2. Add a test job to the agent-run queue
 *  3. Wait briefly for processing (simulated)
 *  4. Verify job was created
 *  5. Output PASS/FAIL
 *
 * Usage: node scripts/verify-queue.mjs
 */

import { Queue, Worker } from 'bullmq'
import IORedis from 'ioredis'

const REDIS_HOST = process.env.REDIS_HOST || 'localhost'
const REDIS_PORT = Number(process.env.REDIS_PORT) || 6379
const REDIS_DB = Number(process.env.REDIS_DB) || 0

const QUEUE_NAME = 'agent-run'
const TEST_RUN_ID = `test_run_${Date.now()}`
const TEST_CONVERSATION_ID = `test_conv_${Date.now()}`

async function main() {
  console.log('=== BullMQ Queue Verification ===')
  console.log(`Redis: ${REDIS_HOST}:${REDIS_PORT}/${REDIS_DB}`)
  console.log(`Test run ID: ${TEST_RUN_ID}`)
  console.log()

  // ── 1. Connect ────────────────────────────────────────
  console.log('[1/5] Connecting to Redis...')
  const connection = new IORedis({
    host: REDIS_HOST,
    port: REDIS_PORT,
    db: REDIS_DB,
    maxRetriesPerRequest: null,
    lazyConnect: true,
  })

  try {
    await connection.connect()
    console.log('  ✓ Connected')
  } catch (err) {
    console.error('  ✗ FAILED to connect:', err.message)
    process.exit(1)
  }

  // ── 2. Create queue ───────────────────────────────────
  console.log('[2/5] Creating BullMQ queue...')
  const queue = new Queue(QUEUE_NAME, { connection })
  console.log('  ✓ Queue created')

  // ── 3. Add test job ──────────────────────────────────
  console.log('[3/5] Adding test job...')
  const job = await queue.add(
    QUEUE_NAME,
    {
      runId: TEST_RUN_ID,
      conversationId: TEST_CONVERSATION_ID,
      agentId: 'test_agent',
      taskId: 'verify',
    },
    {
      jobId: `${TEST_RUN_ID}:verify:`,
      attempts: 1,
    },
  )
  console.log(`  ✓ Job added: ${job.id}`)

  // ── 4. Verify job state ──────────────────────────────
  console.log('[4/5] Verifying job state...')
  const fetched = await queue.getJob(job.id)
  if (!fetched) {
    console.log('  ✗ FAILED: Job not found after adding')
    await connection.quit()
    process.exit(1)
  }

  const state = await fetched.getState()
  console.log(`  ✓ Job found with state: ${state}`)
  console.log(`  ✓ Job data: runId=${fetched.data.runId}, conversationId=${fetched.data.conversationId}`)

  // ── 5. Cleanup & report ──────────────────────────────
  console.log('[5/5] Cleaning up...')
  await job.remove()
  await queue.close()
  await connection.quit()
  console.log('  ✓ Cleanup complete')
  console.log()
  console.log('============================================')
  console.log('RESULT: PASS')
  console.log('============================================')
  process.exit(0)
}

main().catch((err) => {
  console.error('============================================')
  console.error('RESULT: FAIL')
  console.error(err.message || String(err))
  console.error('============================================')
  process.exit(1)
})

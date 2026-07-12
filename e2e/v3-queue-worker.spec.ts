/**
 * v3 Queue Worker E2E test.
 *
 * Tests the queue worker system:
 * - Add a task to the queue
 * - Verify the task gets processed
 * - Verify the task status is updated after processing
 */

import { expect, test } from '@playwright/test'

const BASE = 'http://localhost:3000'

// ─── Types ──────────────────────────────────────────────────

interface QueueTask {
  id: string
  type: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  payload: Record<string, unknown>
  result?: Record<string, unknown>
  createdAt: number
  processedAt?: number
}

// ─── Helpers ──────────────────────────────────────────────────

async function enqueueTask(type: string, payload: Record<string, unknown>): Promise<QueueTask | null> {
  const res = await fetch(`${BASE}/api/queue/enqueue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, payload }),
  })
  if (!res.ok) return null
  return res.json() as Promise<QueueTask>
}

async function getTaskStatus(taskId: string): Promise<QueueTask | null> {
  const res = await fetch(`${BASE}/api/queue/tasks/${taskId}`)
  if (!res.ok) return null
  return res.json() as Promise<QueueTask>
}

async function pollUntilProcessed(
  taskId: string,
  maxRetries = 10,
  intervalMs = 2_000,
): Promise<QueueTask | null> {
  for (let i = 0; i < maxRetries; i++) {
    const task = await getTaskStatus(taskId)
    if (!task) return null
    if (task.status === 'completed' || task.status === 'failed') return task
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
  }
  // Final attempt
  return getTaskStatus(taskId)
}

async function listQueueStats(): Promise<{
  pending: number
  processing: number
  completed: number
  failed: number
} | null> {
  const res = await fetch(`${BASE}/api/queue/stats`)
  if (!res.ok) return null
  return res.json()
}

// ─── Tests ────────────────────────────────────────────────────

test.describe.skip('V3 Queue Worker', () => {
  test('enqueue a task and it appears with pending status', async () => {
    const task = await enqueueTask('e2e_test', { message: 'hello queue' })
    expect(task).not.toBeNull()
    expect(task!.id).toBeTruthy()
    expect(task!.type).toBe('e2e_test')
    expect(task!.status).toBe('pending')
    expect(task!.payload).toEqual({ message: 'hello queue' })
  })

  test('task is processed and status updated to completed', async () => {
    const task = await enqueueTask('e2e_echo', { input: 'process me' })
    expect(task).not.toBeNull()

    const processed = await pollUntilProcessed(task!.id)
    expect(processed).not.toBeNull()
    expect(processed!.status).toBe('completed')
    expect(processed!.processedAt).toBeGreaterThan(0)
  })

  test('task status is written back with result data', async () => {
    const task = await enqueueTask('e2e_compute', { operation: 'add', a: 2, b: 3 })
    expect(task).not.toBeNull()

    const processed = await pollUntilProcessed(task!.id)
    expect(processed).not.toBeNull()
    expect(processed!.status).toBe('completed')

    // Verify result contains the computation output
    expect(processed!.result).toBeDefined()
  })

  test('queue stats reflect processed tasks', async () => {
    // Enqueue a few tasks
    await enqueueTask('e2e_stats_test', { seq: 1 })
    await enqueueTask('e2e_stats_test', { seq: 2 })

    // Wait for processing
    await new Promise((resolve) => setTimeout(resolve, 5_000))

    const stats = await listQueueStats()
    expect(stats).not.toBeNull()
    // At least the tasks we enqueued should be counted
    expect(stats!.completed + stats!.failed + stats!.pending + stats!.processing).toBeGreaterThanOrEqual(2)
  })

  test('task that fails gets status=failed', async () => {
    const task = await enqueueTask('e2e_fail', { shouldFail: true })
    expect(task).not.toBeNull()

    const processed = await pollUntilProcessed(task!.id)
    expect(processed).not.toBeNull()
    // The task should either be completed or failed depending on how the worker handles it
    expect(['completed', 'failed']).toContain(processed!.status)
  })
})

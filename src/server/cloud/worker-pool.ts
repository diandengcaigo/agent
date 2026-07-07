/**
 * V4 POC-3 Distributed Worker Pool
 *
 * Manages a pool of remote workers with tag-based routing,
 * heartbeat failure detection, and automatic rebalancing.
 */

export type WorkerTag = string

export interface WorkerRegistration {
  workerId: string
  tags: WorkerTag[]
  capacity: number // max concurrent tasks
  lastHeartbeat: number // unix timestamp ms
  activeTasks: Set<string>
  healthy: boolean
}

export interface TaskAssignment {
  taskId: string
  workerId: string
  assignedAt: number
}

export interface AssignTaskRequirements {
  requiredTags: WorkerTag[]
  priority?: number // higher = more urgent
}

export class WorkerPool {
  private workers: Map<string, WorkerRegistration> = new Map()
  private assignments: Map<string, TaskAssignment> = new Map() // taskId -> assignment
  private readonly heartbeatTimeoutMs: number

  constructor(heartbeatTimeoutMs = 30_000) {
    this.heartbeatTimeoutMs = heartbeatTimeoutMs
  }

  /**
   * Register a remote worker with its tags and capacity.
   */
  registerWorker(workerId: string, tags: WorkerTag[], capacity: number): void {
    this.workers.set(workerId, {
      workerId,
      tags: [...tags],
      capacity,
      lastHeartbeat: Date.now(),
      activeTasks: new Set(),
      healthy: true,
    })
  }

  /**
   * Unregister a worker and reassign its tasks.
   */
  unregisterWorker(workerId: string): void {
    const worker = this.workers.get(workerId)
    if (!worker) return

    // Reassign all tasks from this worker
    for (const taskId of Array.from(worker.activeTasks)) {
      this.assignments.delete(taskId)
    }

    this.workers.delete(workerId)
  }

  /**
   * Assign a task to the best matching worker based on required tags.
   * Returns the assignment or null if no suitable worker is available.
   */
  assignTask(taskId: string, requirements: AssignTaskRequirements): TaskAssignment | null {
    const candidates: { workerId: string; score: number }[] = []

    for (const [id, worker] of Array.from(this.workers)) {
      if (!worker.healthy) continue
      if (worker.activeTasks.size >= worker.capacity) continue

      // Check that the worker has ALL required tags
      const hasAllTags = requirements.requiredTags.every((tag) => worker.tags.includes(tag))
      if (!hasAllTags) continue

      // Score: prefer workers with more free capacity
      const freeCapacity = worker.capacity - worker.activeTasks.size
      candidates.push({ workerId: id, score: freeCapacity })
    }

    if (candidates.length === 0) return null

    // Sort by score descending (most free capacity first)
    candidates.sort((a, b) => b.score - a.score)

    const chosenId = candidates[0].workerId
    const worker = this.workers.get(chosenId)!
    worker.activeTasks.add(taskId)

    const assignment: TaskAssignment = {
      taskId,
      workerId: chosenId,
      assignedAt: Date.now(),
    }
    this.assignments.set(taskId, assignment)
    return assignment
  }

  /**
   * Record a heartbeat from a worker.
   */
  heartbeat(workerId: string): void {
    const worker = this.workers.get(workerId)
    if (!worker) return
    worker.lastHeartbeat = Date.now()
    worker.healthy = true
  }

  /**
   * Check for workers that have missed their heartbeats and mark them unhealthy.
   */
  checkFailures(): string[] {
    const now = Date.now()
    const failed: string[] = []

    for (const [id, worker] of Array.from(this.workers)) {
      if (now - worker.lastHeartbeat > this.heartbeatTimeoutMs && worker.healthy) {
        worker.healthy = false
        failed.push(id)
      }
    }

    return failed
  }

  /**
   * Rebalance: redistribute tasks from unhealthy or overloaded workers
   * to healthy workers with free capacity.
   */
  rebalance(): string[] {
    const reassigned: string[] = []
    const unhealthyTasks: { taskId: string; requirements?: AssignTaskRequirements }[] = []

    // Collect tasks from unhealthy workers
    for (const worker of Array.from(this.workers.values())) {
      if (!worker.healthy && worker.activeTasks.size > 0) {
        for (const taskId of Array.from(worker.activeTasks)) {
          const existing = this.assignments.get(taskId)
          if (existing) {
            unhealthyTasks.push({ taskId })
            this.assignments.delete(taskId)
          }
        }
        worker.activeTasks.clear()
      }
    }

    // Try to reassign orphaned tasks
    for (const { taskId } of unhealthyTasks) {
      // Attempt reassignment with unknown requirements (broadest match)
      const assignment = this.assignTask(taskId, { requiredTags: [] })
      if (assignment) {
        reassigned.push(taskId)
      }
    }

    return reassigned
  }

  /** Get a snapshot of all registered workers. */
  getWorkers(): Map<string, WorkerRegistration> {
    return new Map(this.workers)
  }

  /** Get the current task assignments. */
  getAssignments(): Map<string, TaskAssignment> {
    return new Map(this.assignments)
  }

  /** Get the count of healthy workers. */
  getHealthyCount(): number {
    let count = 0
    for (const worker of Array.from(this.workers.values())) {
      if (worker.healthy) count++
    }
    return count
  }
}

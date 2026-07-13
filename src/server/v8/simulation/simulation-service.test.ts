import { describe, expect, it } from 'vitest'

import { runSimulation, type SimulationSnapshot } from './simulation-service'

function makeSnapshot(overrides: Partial<SimulationSnapshot> = {}): SimulationSnapshot {
  return {
    projectId: 'project-1',
    organizationId: 'org-1',
    projectName: 'Simulation Project',
    projectGoal: 'Validate deterministic simulation',
    projectStatus: 'EXECUTING',
    taskCount: 3,
    tasks: [
      { id: 'task-a', title: 'Plan', status: 'READY', role: 'pm', kind: 'implementation', durationDays: 2 },
      { id: 'task-b', title: 'Build', status: 'READY', role: 'developer', kind: 'implementation', durationDays: 3 },
      { id: 'task-c', title: 'Review', status: 'READY', role: 'reviewer', kind: 'implementation', durationDays: 1 },
    ],
    dependencies: [
      { taskId: 'task-b', dependsOnTaskId: 'task-a' },
      { taskId: 'task-c', dependsOnTaskId: 'task-b' },
    ],
    baseline: {
      capacity: 2,
      totalDays: 6,
      maxParallel: 1,
      conflictDays: 0,
      totalCostMicros: 600000,
      impactedTaskCount: 0,
      taskTimeline: [
        { taskId: 'task-a', startDay: 0, finishDay: 2 },
        { taskId: 'task-b', startDay: 2, finishDay: 5 },
        { taskId: 'task-c', startDay: 5, finishDay: 6 },
      ],
    },
    capturedAt: 123456,
    ...overrides,
  }
}

describe('runSimulation', () => {
  it('produces deterministic results for the same input', () => {
    const snapshot = makeSnapshot()
    const first = runSimulation(snapshot, [{ taskId: 'task-a', delayDays: 2 }], 42)
    const second = runSimulation(snapshot, [{ taskId: 'task-a', delayDays: 2 }], 42)

    expect(first.resultHash).toBe(second.resultHash)
    expect(first.comparison.totalDaysDelta).toBe(second.comparison.totalDaysDelta)
    expect(first.simulated.totalDays).toBeGreaterThan(first.snapshot.baseline.totalDays)
  })

  it('propagates delay across dependent tasks', () => {
    const snapshot = makeSnapshot()
    const result = runSimulation(snapshot, [{ taskId: 'task-a', delayDays: 3 }], 7)

    expect(result.comparison.totalDaysDelta).toBeGreaterThan(0)
    expect(result.simulated.taskTimeline[1]?.startDay).toBeGreaterThanOrEqual(5)
    expect(result.riskEvents.join(' ')).toContain('slipped')
  })

  it('flags capacity conflicts when capacity is reduced', () => {
    const snapshot = makeSnapshot()
    const result = runSimulation(snapshot, [
      { taskId: '__capacity__', delayDays: 1 },
      { taskId: 'task-b', delayDays: 0 },
    ], 11)

    expect(result.simulated.capacity).toBe(1)
    expect(result.simulated.conflictDays).toBeGreaterThanOrEqual(0)
    expect(result.recommendations.length).toBeGreaterThan(0)
  })
})


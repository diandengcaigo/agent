import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  createStaffingAssignment: vi.fn(),
  getStaffingReadiness: vi.fn(),
  listStaffingAssignments: vi.fn(),
  updateStaffingAssignment: vi.fn(),
}))

vi.mock('@/server/staffing-service', () => service)

import { GET, PATCH, POST } from './route'

function jsonRequest(body: unknown, method: 'POST' | 'PATCH') {
  return new Request('http://localhost/api/projects/prj_1/staffing', {
    method,
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/projects/[id]/staffing', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns staffing assignments and readiness', async () => {
    service.listStaffingAssignments.mockResolvedValue([{ id: 'sta_1', roleName: 'Lead' }])
    service.getStaffingReadiness.mockResolvedValue({
      status: 'READY',
      reason: null,
      totalAssignments: 1,
      openAssignments: 0,
      staffedAssignments: 1,
      handedOffAssignments: 0,
      missingBackups: 0,
      missingHandoverSummaries: 0,
      missingDependencyContracts: 0,
      capacitySummary: {
        requested: 80,
        averageCapacityPercent: 80,
      },
      dependencySummary: {
        linkedAssignments: 1,
        missingContracts: 0,
      },
      handoverSummary: {
        documentedAssignments: 1,
        missingDocuments: 0,
      },
      blockers: [],
      nextStep: 'Staffing is launch-ready. Keep backups and handover documentation current as work moves.',
    })

    const response = await GET(new Request('http://localhost/api/projects/prj_1/staffing'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      assignments: [{ id: 'sta_1', roleName: 'Lead' }],
      readiness: {
        status: 'READY',
        reason: null,
        totalAssignments: 1,
        openAssignments: 0,
        staffedAssignments: 1,
        handedOffAssignments: 0,
        missingBackups: 0,
        missingHandoverSummaries: 0,
        missingDependencyContracts: 0,
        capacitySummary: {
          requested: 80,
          averageCapacityPercent: 80,
        },
        dependencySummary: {
          linkedAssignments: 1,
          missingContracts: 0,
        },
        handoverSummary: {
          documentedAssignments: 1,
          missingDocuments: 0,
        },
        blockers: [],
        nextStep: 'Staffing is launch-ready. Keep backups and handover documentation current as work moves.',
      },
      snapshot: {
        status: 'READY',
        reason: null,
        totalAssignments: 1,
        openAssignments: 0,
        staffedAssignments: 1,
        handedOffAssignments: 0,
        missingBackups: 0,
        missingHandoverSummaries: 0,
        missingDependencyContracts: 0,
        capacitySummary: {
          requested: 80,
          averageCapacityPercent: 80,
        },
        dependencySummary: {
          linkedAssignments: 1,
          missingContracts: 0,
        },
        handoverSummary: {
          documentedAssignments: 1,
          missingDocuments: 0,
        },
        blockers: [],
        nextStep: 'Staffing is launch-ready. Keep backups and handover documentation current as work moves.',
      },
    })
  })

  it('creates a staffing assignment', async () => {
    service.createStaffingAssignment.mockResolvedValue({ id: 'sta_1', roleName: 'Lead' })

    const response = await POST(
      jsonRequest(
        {
          roleName: ' Lead ',
          assigneeId: 'ag_lead',
          backupAssigneeId: 'ag_backup',
          capacityPercent: 80,
          handoverSummary: 'Ready to transfer',
          dependencyTeam: 'platform',
          dependencyContract: 'Shared API contract',
          status: 'STAFFED',
        },
        'POST',
      ),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(201)
    expect(service.createStaffingAssignment).toHaveBeenCalledWith('prj_1', expect.objectContaining({
      roleName: ' Lead ',
      assigneeId: 'ag_lead',
      status: 'STAFFED',
    }))
  })

  it('updates a staffing assignment', async () => {
    service.updateStaffingAssignment.mockResolvedValue({ id: 'sta_1', roleName: 'Lead', version: 2 })

    const response = await PATCH(
      jsonRequest(
        {
          id: 'sta_1',
          expectedVersion: 1,
          status: 'HANDED_OFF',
          handoverSummary: 'Transferred to backup',
        },
        'PATCH',
      ),
      { params: Promise.resolve({ id: 'prj_1' }) },
    )

    expect(response.status).toBe(200)
    expect(service.updateStaffingAssignment).toHaveBeenCalledWith(
      'sta_1',
      expect.objectContaining({
        expectedVersion: 1,
        status: 'HANDED_OFF',
      }),
      'prj_1',
    )
  })
})

import { describe, expect, it } from 'vitest'

import { createProject } from '@/server/project-service'
import { createProjectTask } from '@/server/paac-task-service'
import { createProjectApproval } from '@/server/paac-approval-service'
import { listProjectEvents } from '@/server/paac-event-service'

import { runPaacDeliveryDossier } from './paac-delivery-dossier'

describe('paac-delivery-dossier', () => {
  it('produces a delivery dossier for the current PAAC project', async () => {
    const project = await createProject({ name: 'Delivery dossier', goal: 'Complete PAAC handover' })
    await createProjectTask({ projectId: project.id, title: 'Slice task' })
    await createProjectApproval({ projectId: project.id, request: { action: 'review' }, riskLevel: 'medium' })

    const dossier = await runPaacDeliveryDossier({
      projectId: project.id,
      releaseId: 'v6.1',
      deploymentProfile: 'team',
    })

    expect(dossier.projectId).toBe(project.id)
    expect(dossier.checks.some((check) => check.id === 'vertical-slice-01')).toBe(true)
    expect(dossier.checks.some((check) => check.id === 'handover-pack')).toBe(true)
    expect(dossier.checks.some((check) => check.id === 'runtime-extension-prs')).toBe(true)
    expect(dossier.checks.some((check) => check.id === 'compliance-baseline')).toBe(true)
    expect(Array.isArray(await listProjectEvents(project.id))).toBe(true)
  })
})

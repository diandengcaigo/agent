import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { createGoldenPathProject } from '@/server/golden-path-service'

import { GET as getWorkspace } from './route'

describe('/api/v8/workspace', () => {
  beforeEach(() => {
    process.env.AGENTHUB_V8_FEATURES =
      'workspaceEnabled=true,workspaceApprovals=true,workspaceArtifacts=true,workspaceRecovery=true,workspaceTimeline=true'
    resetV8FeatureFlags()
  })

  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
  })

  it('returns a controlled unavailable response when the feature is disabled', async () => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()

    const response = await getWorkspace(new Request('http://localhost/api/v8/workspace'))
    expect(response.status).toBe(404)
  })

  it('returns workspace data for the selected organization', async () => {
    const seedBody = await createGoldenPathProject({
      name: 'WP7 Workspace POC Project',
      goal: 'Validate unified workspace context for project, task, approval, artifact, and recovery lanes.',
      createdBy: 'local-user',
    })

    const response = await getWorkspace(
      new Request(`http://localhost/api/v8/workspace?orgId=${encodeURIComponent(seedBody.project.ownerId)}&projectId=${encodeURIComponent(seedBody.project.id)}&role=admin`),
    )
    expect(response.status).toBe(200)

    const body = (await response.json()) as { workspace: { organizationId: string; projectContext: { project: { id: string } } | null; summary: { taskCount: number } } }
    expect(body.workspace.organizationId).toBe(seedBody.project.ownerId)
    expect(body.workspace.projectContext?.project.id).toBe(seedBody.project.id)
    expect(body.workspace.summary.taskCount).toBeGreaterThan(0)
  })
})

import { expect, test, type Page } from '@playwright/test'

async function seedGoldenPathProject(page: Page): Promise<{
  project: { id: string }
  prdArtifact: { id: string } | null
  manifest: { id: string } | null
}> {
  const response = await page.request.post('/api/projects/golden-path', {
    headers: { referer: 'http://localhost/' },
    data: {
      name: 'Testing Golden Path',
      goal: 'E2E test: build a Todo Web App and verify the complete golden path flow.',
    },
  })
  if (!response.ok()) {
    throw new Error(`Seed failed (${response.status()}): ${await response.text()}`)
  }
  const body = (await response.json()) as {
    project: { id: string }
    prdArtifact: { id: string } | null
    manifest: { id: string } | null
  }
  expect(body.project?.id).toBeTruthy()
  expect(body.prdArtifact?.id).toBeTruthy()
  expect(body.manifest?.id).toBeTruthy()
  return body
}

test.describe('Golden Path E2E', () => {
  test('seed project → verify overview, tasks, approvals, artifacts', async ({ page }) => {
    const seeded = await seedGoldenPathProject(page)
    const projectId = seeded.project.id
    const prdArtifactId = seeded.prdArtifact?.id

    await page.goto(`/projects/${projectId}`)
    await expect(page.getByText('Current snapshot', { exact: true })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('link', { name: 'Open linked conversation' })).toBeVisible()

    const recoveryResp = await page.request.get(`/api/projects/${projectId}/recovery`)
    if (!recoveryResp.ok()) {
      throw new Error(`Recovery snapshot failed (${recoveryResp.status()}): ${await recoveryResp.text()}`)
    }
    const recoveryBody = (await recoveryResp.json()) as {
      snapshot: {
        taskCounts: Record<string, number>
        approvalCounts: Record<string, number>
      }
    }
    const totalTasks = Object.values(recoveryBody.snapshot.taskCounts).reduce((sum, count) => sum + count, 0)
    expect(totalTasks).toBeGreaterThanOrEqual(3)
    expect(recoveryBody.snapshot.approvalCounts.REQUESTED ?? 0).toBeGreaterThanOrEqual(1)

    const approvalsResp = await page.request.get(`/api/projects/${projectId}/approvals`)
    if (!approvalsResp.ok()) {
      throw new Error(`Approval list failed (${approvalsResp.status()}): ${await approvalsResp.text()}`)
    }
    const approvalsBody = (await approvalsResp.json()) as {
      approvals: Array<{ request: { action: string }; status: string }>
    }
    expect(approvalsBody.approvals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: 'REQUESTED', request: expect.objectContaining({ action: 'npm.install' }) }),
      ]),
    )

    if (prdArtifactId) {
      const artifactResp = await page.request.get(`/api/artifacts/${prdArtifactId}`)
      if (!artifactResp.ok()) {
        throw new Error(`Artifact fetch failed (${artifactResp.status()}): ${await artifactResp.text()}`)
      }
      const artifactBody = (await artifactResp.json()) as { artifact: { title: string } }
      expect(artifactBody.artifact.title).toBe('Todo Web App PRD')
    }
  })
})

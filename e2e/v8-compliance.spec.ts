import { expect, test, type Page } from '@playwright/test'

test.describe('V8 continuous compliance POC', () => {
  test('runs a release readiness compliance check and replays it deterministically', async ({ page }) => {
    const project = await seedProject(page)

    const runResponse = await page.request.post('/api/v8/compliance/runs', {
      headers: { referer: 'http://localhost/' },
      data: {
        organizationId: project.ownerId,
        projectId: project.id,
        policyPackId: 'release-readiness',
        createdBy: 'local-user',
      },
    })
    expect(runResponse.ok(), await runResponse.text()).toBeTruthy()
    const runBody = (await runResponse.json()) as {
      run: { id: string; conclusion: string; organizationId: string }
    }
    expect(runBody.run.conclusion).toBe('PASS')
    expect(runBody.run.organizationId).toBe(project.ownerId)

    const replayResponse = await page.request.post(`/api/v8/compliance/runs/${runBody.run.id}/replay`, {
      headers: { referer: 'http://localhost/' },
      data: { createdBy: 'local-user' },
    })
    expect(replayResponse.ok(), await replayResponse.text()).toBeTruthy()
    const replayBody = (await replayResponse.json()) as { replay: { matches: boolean } }
    expect(replayBody.replay.matches).toBe(true)

    await page.goto(
      `/v8/compliance?orgId=${encodeURIComponent(project.ownerId)}&projectId=${encodeURIComponent(project.id)}&runId=${encodeURIComponent(runBody.run.id)}&role=admin`,
    )

    await expect(page.getByRole('heading', { name: /Continuous compliance/i })).toBeVisible()
    await expect(page.getByText('Deterministic result', { exact: true })).toBeVisible()
    await expect(page.getByText('Release readiness findings', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Evidence package' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Replay chain' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Feature flags' })).toBeVisible()
    await expect(page.getByText('PASS', { exact: true }).first()).toBeVisible()
  })
})

async function seedProject(page: Page) {
  const response = await page.request.post('/api/projects/golden-path', {
    headers: { referer: 'http://localhost/' },
    data: {
      name: 'WP6 Compliance POC Project',
      goal: 'Validate deterministic release readiness compliance and replayable evidence packages.',
    },
  })
  if (!response.ok()) {
    throw new Error(`Seed failed (${response.status()}): ${await response.text()}`)
  }
  const body = (await response.json()) as { project: { id: string; ownerId: string; name: string } }
  expect(body.project?.id).toBeTruthy()
  expect(body.project?.ownerId).toBeTruthy()
  return body.project
}

import { expect, test, type Page } from '@playwright/test'

test.describe('V8 organizational memory POC', () => {
  test('writes, searches, and renders org-scoped memory with lineage', async ({ page }) => {
    const project = await seedProject(page)
    const orgId = project.ownerId ?? 'local-user'

    const writeResponse = await page.request.post('/api/v8/memory', {
      headers: { referer: 'http://localhost/' },
      data: {
        organizationId: orgId,
        memoryType: 'fact',
        title: 'Rollback lesson',
        content: 'Rollback rehearsal must happen before release promotion.',
        sourceType: 'retro',
        sourceId: 'retro-1',
        sourceEvidenceRefs: ['evidence:rollback'],
        createdBy: 'local-user',
      },
    })
    expect(writeResponse.ok(), await writeResponse.text()).toBeTruthy()
    const writeBody = (await writeResponse.json()) as { memory: { id: string } }
    expect(writeBody.memory.id).toBeTruthy()

    const searchResponse = await page.request.post('/api/v8/memory/search', {
      headers: { referer: 'http://localhost/' },
      data: {
        organizationId: orgId,
        query: 'rollback rehearsal',
        role: 'member',
      },
    })
    expect(searchResponse.ok(), await searchResponse.text()).toBeTruthy()
    const searchBody = (await searchResponse.json()) as { results: Array<{ title: string }> }
    expect(searchBody.results.some((item) => item.title === 'Rollback lesson')).toBeTruthy()

    await page.goto(`/v8/memory?orgId=${encodeURIComponent(orgId)}&q=decision&role=member`)

    await expect(page.getByText('Organizational memory', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Memory records', { exact: true })).toBeVisible()
    await expect(page.getByText('Feature flags', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Controlled self-improvement' })).toBeVisible()
  })
})

async function seedProject(page: Page) {
  const response = await page.request.post('/api/projects/golden-path', {
    headers: { referer: 'http://localhost/' },
    data: {
      name: 'WP4 Memory POC Project',
      goal: 'Validate organizational memory write, search, lineage, and isolation.',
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

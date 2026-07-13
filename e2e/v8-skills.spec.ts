import { expect, test, type Page } from '@playwright/test'

test.describe('V8 skill evolution POC', () => {
  test('shows the registry surface for a seeded skill', async ({ page }) => {
    const skill = await seedSkill(page)

    await page.goto('/v8/skills')

    await expect(page.getByRole('heading', { name: /Skill evolution/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Live skill set' })).toBeVisible()
    await expect(page.locator('[data-slot="card-title"]', { hasText: skill.name })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save skill' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Import bundle' })).toBeVisible()
    await expect(page.getByText('/api/agent-skills', { exact: true })).toBeVisible()
  })
})

async function seedSkill(page: Page) {
  const response = await page.request.post('/api/agent-skills', {
    headers: { referer: 'http://localhost/' },
    data: {
      name: 'WP8 Skills POC',
      description: 'Seeded registry entry for the skill evolution first POC.',
      content: '# skill\n- keep it deterministic\n',
      triggerKeywords: ['skills', 'registry'],
      tags: ['wp8', 'poc'],
    },
  })

  if (!response.ok()) {
    throw new Error(`Skill seed failed (${response.status()}): ${await response.text()}`)
  }

  const body = (await response.json()) as { skill: { id: string; name: string } }
  expect(body.skill?.id).toBeTruthy()
  expect(body.skill?.name).toBe('WP8 Skills POC')
  return body.skill
}

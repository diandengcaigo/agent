import { expect, test, type Page } from '@playwright/test'

test.describe('V8 industry packs POC', () => {
  test('validates, installs, activates, seeds a project, and uninstalls without breaking references', async ({ page }) => {
    await page.goto('/v8/industry-packs')

    await expect(page.getByRole('heading', { name: /Industry packs/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Built-in industry pack', exact: true })).toBeVisible()
    await expect(page.getByText('Software Delivery Pack', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Validate', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Install', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Activate', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Deactivate', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Uninstall', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Create project', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Validate', exact: true }).click()
    await expect(page.getByText('Built-in catalog', { exact: true }).first()).toBeVisible()

    await page.getByRole('button', { name: 'Install', exact: true }).click()
    await expect(page.getByText('State: installed', { exact: false })).toBeVisible()

    const installedDetail = await getJson<{
      installation: { installation: { id: string; status: string } } | null
    }>(page, '/api/v8/industry-packs/software-delivery-pack')
    expect(installedDetail.installation?.installation.status).toBe('installed')
    const installedId = installedDetail.installation?.installation.id
    expect(installedId).toBeTruthy()

    const duplicateInstall = await postJson<{
      installation: { installation: { id: string; status: string } }
    }>(page, '/api/v8/industry-packs/software-delivery-pack/install', {
      installedBy: 'browser-validation',
    })
    expect(duplicateInstall.installation.installation.status).toBe('installed')
    expect(duplicateInstall.installation.installation.id).toBe(installedId)

    await page.getByRole('button', { name: 'Activate', exact: true }).click()
    await expect(page.getByText('State: active', { exact: false })).toBeVisible()

    await page.getByRole('link', { name: 'Create project', exact: true }).click()
    await expect(page).toHaveURL(/\/projects\/new\?template=software-delivery-pack/)
    await expect(page.getByLabel('项目名称')).toHaveValue('Software Delivery Pack Pilot')
    await expect(page.getByLabel('目标描述')).toHaveValue(
      'Validate the built-in software delivery pack by creating a pack-backed project with known guardrails, approval gates, and compliance hooks.',
    )
    await expect(page.getByLabel('风格偏好')).toHaveValue('Use the built-in software delivery pack defaults with clear, controlled UI states.')
    await expect(page.getByLabel('验收标准')).toHaveValue(
      '1. The project is created from the pack template.\n2. Core approvals and compliance hooks are visible.\n3. The project can be reviewed from the new workspace surface.',
    )

    await page.locator('input[type="checkbox"]').check()
    await page.getByRole('button', { name: '创建项目' }).click()
    await page.waitForURL((url) => url.pathname.startsWith('/projects/') && !url.pathname.endsWith('/new'))
    const createdProjectId = page.url().split('/projects/')[1]?.split('?')[0]
    expect(createdProjectId).toBeTruthy()

    const createdProject = await getJson<{ project: { id: string; name: string } }>(page, `/api/projects/${encodeURIComponent(createdProjectId!)}`)
    expect(createdProject.project.id).toBe(createdProjectId)
    expect(createdProject.project.name).toBe('Software Delivery Pack Pilot')

    await page.goto('/v8/industry-packs')
    await page.getByRole('button', { name: 'Deactivate', exact: true }).click()
    await expect(page.getByText('State: inactive', { exact: false })).toBeVisible()

    await page.getByRole('button', { name: 'Uninstall', exact: true }).click()
    await expect(page.getByText('State: uninstalled', { exact: false })).toBeVisible()

    const otherOrgPack = await getJson<{
      installation: { installation: { status: string } } | null
    }>(page, '/api/v8/industry-packs/software-delivery-pack', {
      headers: {
        'x-org-id': 'org-wp9-other',
        'x-org-role': 'admin',
      },
    })
    expect(otherOrgPack.installation).toBeNull()

    const keptProject = await getJson<{ project: { id: string; name: string } }>(
      page,
      `/api/projects/${encodeURIComponent(createdProjectId!)}`,
    )
    expect(keptProject.project.id).toBe(createdProjectId)
    expect(keptProject.project.name).toBe('Software Delivery Pack Pilot')
  })

  test('shows a blocked viewer state with governance context', async ({ page }) => {
    await page.goto('/v8/industry-packs/software-delivery-pack?role=viewer&orgId=org-viewer')

    await expect(page.getByRole('heading', { name: 'Install controls' })).toBeVisible()
    await expect(page.getByText('Viewer access cannot mutate capability state.').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Install', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Activate', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Uninstall', exact: true })).toBeDisabled()
    await expect(page.getByText('Governance matrix', { exact: true })).toBeVisible()
    await expect(page.getByText('Permission: Viewer access is review-only.', { exact: false })).toBeVisible()
  })
})

async function getJson<T>(
  page: Page,
  path: string,
  options?: { headers?: Record<string, string> },
): Promise<T> {
  const response = await page.request.get(path, {
    headers: {
      Origin: 'http://localhost',
      ...(options?.headers ?? {}),
    },
  })
  const text = await response.text()
  expect(response.ok(), text).toBeTruthy()
  return JSON.parse(text) as T
}

async function postJson<T>(page: Page, path: string, body: unknown): Promise<T> {
  const response = await page.request.post(path, {
    headers: { Origin: 'http://localhost' },
    data: body,
  })
  const text = await response.text()
  expect(response.ok(), text).toBeTruthy()
  return JSON.parse(text) as T
}

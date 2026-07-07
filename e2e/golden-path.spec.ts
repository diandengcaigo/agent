import { expect, test, type Page } from '@playwright/test'

const MOCK_AGENT = 'E2E Mock'

// ─── 辅助函数 ────────────────────────────────────────────────

async function createSingleChat(page: Page, agentName: string = MOCK_AGENT) {
  await page.goto('/')
  await page.getByRole('button', { name: '新建对话' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button').filter({ hasText: agentName }).first().click()
  await expect(dialog.getByText(/将创建单聊/)).toBeVisible()
  await dialog.getByRole('button', { name: '创建' }).click()
  await expect(dialog).toBeHidden()
}

/**
 * 通过 golden-path API 创建一个预填充了任务和审批的项目，
 * 返回 projectId。
 */
async function seedGoldenPathProject(
  page: Page,
  projectName: string = 'Testing Golden Path',
): Promise<string> {
  const response = await page.request.post('/api/projects/golden-path', {
    data: {
      name: projectName,
      goal: 'E2E: build a Todo Web App and verify golden path flow — create, execute, approve, preview.',
    },
  })
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { project: { id: string } }
  expect(body.project?.id).toBeTruthy()
  return body.project.id
}

/**
 * 获取项目详情，返回当前 version（用于并发安全的状态变更）。
 */
async function getProjectVersion(page: Page, projectId: string): Promise<number> {
  const resp = await page.request.get(`/api/projects/${encodeURIComponent(projectId)}`)
  expect(resp.ok()).toBeTruthy()
  const body = (await resp.json()) as { project: { version: number } }
  return body.project.version
}

/**
 * 获取 READY 状态的任务列表（按创建时间升序）。
 */
async function getReadyTasks(
  page: Page,
  projectId: string,
): Promise<Array<{ id: string; title: string; version: number }>> {
  const resp = await page.request.get(`/api/projects/${encodeURIComponent(projectId)}/tasks`)
  expect(resp.ok()).toBeTruthy()
  const body = (await resp.json()) as {
    tasks: Array<{ id: string; title: string; status: string; version: number; createdAt: number }>
  }
  return body.tasks
    .filter((t) => t.status === 'READY')
    .sort((a, b) => a.createdAt - b.createdAt)
}

/**
 * 领取一个 ready task 并完成任务。
 */
async function claimAndCompleteTask(page: Page, projectId: string, taskId: string, taskVersion: number) {
  // 领取
  const claimResp = await page.request.post(
    `/api/projects/${encodeURIComponent(projectId)}/tasks/claim`,
    { data: { leaseOwner: 'e2e-operator', leaseMs: 15 * 60_000 } },
  )
  // 可能 204 表示没有下一个 ready task，也可能 200 返回被 claim 的 task
  // 如果收到 204，跳过
  if (claimResp.status() === 204) {
    // 没有 ready task 可领——这是正常的
    return
  }
  expect(claimResp.ok()).toBeTruthy()

  // 完成任务
  const completeResp = await page.request.post(
    `/api/project-tasks/${encodeURIComponent(taskId)}/complete`,
    { data: { expectedVersion: taskVersion } },
  )
  expect(completeResp.ok()).toBeTruthy()
}

/**
 * 获取当前项目 PENDING / REQUESTED 状态的审批列表。
 */
async function getPendingApprovals(
  page: Page,
  projectId: string,
): Promise<Array<{ id: string; version: number; status: string }>> {
  const resp = await page.request.get(`/api/projects/${encodeURIComponent(projectId)}/approvals`)
  expect(resp.ok()).toBeTruthy()
  const body = (await resp.json()) as {
    approvals: Array<{ id: string; version: number; status: string }>
  }
  return body.approvals.filter((a) => a.status === 'REQUESTED')
}

/**
 * 审批通过一个 approval。
 */
async function approveApproval(page: Page, approvalId: string, approvalVersion: number) {
  const resp = await page.request.post(
    `/api/project-approvals/${encodeURIComponent(approvalId)}/resolve`,
    {
      data: {
        expectedVersion: approvalVersion,
        status: 'APPROVED',
        resolvedBy: 'e2e-operator',
        decisionReason: 'E2E golden path test — approved',
      },
    },
  )
  expect(resp.ok()).toBeTruthy()
  const body = (await resp.json()) as { approval: { status: string } }
  expect(body.approval.status).toBe('APPROVED')
}

// ─── 测试 ────────────────────────────────────────────────────

test.describe('Golden Path E2E', () => {
  test('创建项目 → 确认目标 → 执行任务 → 审批 → 验证产物', async ({ page }) => {
    // ── Step 1: 访问 /projects 页面 ────────────────────────
    await page.goto('/projects')
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'New project' })).toBeVisible()

    // ── Step 2: 点击创建新项目 ────────────────────────────
    await page.getByRole('link', { name: 'New project' }).click()
    await page.waitForURL('**/projects/new')
    await expect(page.getByRole('heading', { name: 'Create project' })).toBeVisible()

    // ── Step 3: 填写项目名称和目标 ────────────────────────
    await page.getByPlaceholder('Project name').fill('Testing Golden Path')
    await page.getByPlaceholder('Describe the desired outcome...').fill(
      'E2E test: build a Todo Web App and verify the complete golden path flow.',
    )

    // 确认预算和风险
    await page.getByText('Budget and risk confirmation').click()

    // ── Step 4: 提交创建 ──────────────────────────────────
    await page.getByRole('button', { name: 'Create project' }).click()

    // 等待跳转到项目详情页
    await page.waitForURL(/\/projects\/(?!new)/)
    const currentUrl = page.url()
    const projectId = currentUrl.split('/projects/')[1]?.split('/')?.[0] ?? ''
    expect(projectId).toBeTruthy()
    console.log(`[golden-path] Created project via UI: ${projectId}`)

    // 验证项目详情页加载
    await expect(page.getByText(/Current snapshot|Project/)).toBeVisible({ timeout: 15_000 })

    // ── Step 5: 通过 golden-path API 补充任务和审批数据 ──
    // 注意: 通过 UI 创建的项目只有基本信息，没有预填充的任务和审批。
    // 为了完整覆盖 golden path 流程（任务 → 审批 → 产物），
    // 我们在当前项目基础上用 API 填充任务和审批数据。

    // 获取当前项目 version
    const currentVersion = await getProjectVersion(page, projectId)

    // 创建任务: Draft PRD (planning)
    const prdTaskResp = await page.request.post(
      `/api/projects/${encodeURIComponent(projectId)}/tasks`,
      {
        data: {
          title: 'Draft PRD',
          description: 'Write the product requirements for the Todo Web App.',
          kind: 'planning',
        },
      },
    )
    expect(prdTaskResp.ok()).toBeTruthy()
    const prdTask = (await prdTaskResp.json()) as {
      task: { id: string; title: string; version: number; status: string }
    }

    // 创建任务: Implement app shell (depends on PRD)
    const buildTaskResp = await page.request.post(
      `/api/projects/${encodeURIComponent(projectId)}/tasks`,
      {
        data: {
          title: 'Implement app shell and task flow',
          description: 'Build the Todo Web App shell and task editing flow.',
          kind: 'implementation',
          dependsOnTaskIds: [prdTask.task.id],
        },
      },
    )
    expect(buildTaskResp.ok()).toBeTruthy()
    const buildTask = (await buildTaskResp.json()) as {
      task: { id: string; title: string; version: number; status: string }
    }

    // 创建审批 (绑到 build task)
    const approvalResp = await page.request.post(
      `/api/projects/${encodeURIComponent(projectId)}/approvals`,
      {
        data: {
          taskId: buildTask.task.id,
          riskLevel: 'high',
          request: { action: 'npm.install', reason: 'Install dependencies for Todo Web App' },
        },
      },
    )
    expect(approvalResp.ok()).toBeTruthy()
    const approval = (await approvalResp.json()) as {
      approval: { id: string; version: number; status: string }
    }

    // 将项目状态推进到 PLANNING
    const transitionResp = await page.request.post(
      `/api/projects/${encodeURIComponent(projectId)}/transitions`,
      {
        data: {
          expectedVersion: currentVersion,
          status: 'PLANNING',
          reason: 'Tasks and approvals seeded for golden path E2E',
        },
      },
    )
    expect(transitionResp.ok()).toBeTruthy()

    // 刷新页面以看到新创建的任务和审批
    await page.reload()
    await page.waitForURL(`**/projects/${projectId}`)

    // ── Step 6: 导航到任务页面 ────────────────────────────
    await page.goto(`/projects/${projectId}/tasks`)
    await expect(page.getByRole('heading', { name: 'Task execution loop' })).toBeVisible()

    // 验证任务 DAG 出现
    await expect(page.getByText('Draft PRD')).toBeVisible()
    await expect(page.getByText('Implement app shell')).toBeVisible()

    // ── Step 7: 执行一个任务 ──────────────────────────────
    // 点击 "Claim ready task" 按钮
    await page.getByRole('button', { name: 'Claim ready task' }).click()

    // 等待页面刷新（task 变为 RUNNING）
    await expect(page.getByText('RUNNING').first()).toBeVisible({ timeout: 10_000 })

    // 找 RUNNING 状态的任务并点击 Complete
    const runningBadge = page.getByText('RUNNING').first()
    const runningTaskCard = runningBadge.locator('..').locator('..')
    const completeButton = runningTaskCard.getByRole('button', { name: 'Complete' })
    await expect(completeButton).toBeVisible()
    await completeButton.click()

    // 等待页面刷新（task 变为 COMPLETED）
    await expect(page.getByText('COMPLETED').first()).toBeVisible({ timeout: 10_000 })

    // ── Step 8: 导航到审批页面 ────────────────────────────
    await page.goto(`/projects/${projectId}/approvals`)
    await expect(page.getByRole('heading', { name: 'Approval Center' })).toBeVisible()

    // 验证审批出现
    await expect(page.getByText('REQUESTED').first()).toBeVisible({ timeout: 10_000 })

    // ── Step 9: 审批通过 ──────────────────────────────────
    // 找到 Approve 按钮并点击
    const approveButton = page.getByRole('button', { name: 'Approve' }).first()
    await expect(approveButton).toBeVisible()
    await approveButton.click()

    // 等待审批状态变为 APPROVED
    await expect(page.getByText('APPROVED').first()).toBeVisible({ timeout: 10_000 })

    // ── Step 10: 验证产物（Artifacts）页面 ────────────────
    await page.goto(`/projects/${projectId}/artifacts`)
    await expect(page.getByRole('heading', { name: 'Project artifacts' })).toBeVisible()

    // 确认产物页面可访问（可能没有产物，但页面本身应正常加载）
    await expect(page.getByText(/Release manifest|Project artifacts/)).toBeVisible()

    // 验证发布 manifest 区域可见（golden-path seed 创建时包含 manifest）
    await expect(page.getByText(/release manifest/i).first()).toBeVisible({ timeout: 10_000 })
  })
})

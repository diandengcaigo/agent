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

const lastCompleteAgentMsg = (page: Page) =>
  page.locator('[data-role="agent"][data-status="complete"]').last()

/**
 * 通过 golden-path API 创建一个预填充了任务和审批的项目，
 * 返回 projectId 和创建结果。
 */
async function seedGoldenPathProject(
  page: Page,
  projectName: string = 'Golden Path V1 E2E',
): Promise<{
  project: { id: string; version: number; status: string }
  prdTask: { id: string }
  buildTask: { id: string }
  verifyTask: { id: string }
  approval: { id: string; version: number; status: string }
}> {
  const response = await page.request.post('/api/projects/golden-path', {
    data: {
      name: projectName,
      goal: 'E2E Golden Path V1: verify the complete golden-path flow — create, task, approval, recovery.',
    },
  })
  // Debug: log actual response on failure
  if (!response.ok()) {
    const errorBody = await response.text().catch(() => '(unreadable)')
    console.log(`[golden-path-v1] seed API failed: ${response.status()} ${response.statusText()} body=${errorBody}`)
  }
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as {
    project: { id: string; version: number; status: string }
    prdTask: { id: string }
    buildTask: { id: string }
    verifyTask: { id: string }
    approval: { id: string; version: number; status: string }
  }
  expect(body.project?.id).toBeTruthy()
  expect(body.approval?.id).toBeTruthy()
  return body
}

// ─── 测试 1: Todo App 成功链路 ──────────────────────────────

test.describe('Golden Path V1 E2E', () => {
  test('Test 1: Todo App 成功链路 - 创建单聊并发送创建任务指令验证回执', async ({
    page,
  }) => {
    // 创建单聊
    await createSingleChat(page)

    // 发送创建 Todo 项目指令
    const input = page.getByTestId('composer-input')
    await input.fill('创建 Todo 应用项目，列出任务计划')
    await input.press('Enter')

    // 等待 agent 回复完成
    const msg = lastCompleteAgentMsg(page)
    await expect(msg).toBeVisible({ timeout: 30_000 })

    // 验证回复不为空
    await expect(msg).not.toBeEmpty({ timeout: 10_000 })
    console.log('[golden-path-v1] Test 1 PASS: agent replied to task instruction')
  })

  // ─── 测试 2: Landing Page 成功链路 ─────────────────────────

  test('Test 2: Landing Page 成功链路 - 创建单聊并发送创建页面指令验证回复', async ({
    page,
  }) => {
    // 创建单聊
    await createSingleChat(page)

    // 发送创建 Landing Page 指令
    const input = page.getByTestId('composer-input')
    await input.fill('创建一个 Landing Page，设计页面布局和样式')
    await input.press('Enter')

    // 等待 agent 回复
    const msg = lastCompleteAgentMsg(page)
    await expect(msg).toBeVisible({ timeout: 30_000 })

    // 验证回复不为空
    await expect(msg).not.toBeEmpty({ timeout: 10_000 })
    console.log('[golden-path-v1] Test 2 PASS: agent replied to landing page instruction')
  })

  // ─── 测试 3: 拒绝审批链路 ─────────────────────────────────

  test('Test 3: 拒绝审批链路 - 创建 golden-path 项目并通过 API 拒绝审批', async ({
    page,
  }) => {
    // 先导航到首页，确保后续 API 请求有 valid referer
    await page.goto('/')

    // 通过 golden-path API 创建项目（含预置审批）
    const { project, approval } = await seedGoldenPathProject(page)
    console.log(
      `[golden-path-v1] Created project ${project.id} with approval ${approval.id} (version=${approval.version})`,
    )

    // 导航到项目审批页面，验证审批可见
    await page.goto(`/projects/${project.id}/approvals`)
    await expect(page.getByText('Approval Center', { exact: true })).toBeVisible({
      timeout: 15_000,
    })

    // 验证审批请求出现
    await expect(page.getByText('待审批', { exact: true }).first()).toBeVisible({ timeout: 10_000 })

    // 通过 API 拒绝审批
    const rejectResp = await page.request.post(
      `/api/project-approvals/${encodeURIComponent(approval.id)}/resolve`,
      {
        data: {
          expectedVersion: approval.version,
          status: 'REJECTED',
          resolvedBy: 'e2e-operator',
          decisionReason: 'E2E golden path v1 test — rejected as expected',
        },
      },
    )
    expect(rejectResp.ok()).toBeTruthy()
    const rejectBody = (await rejectResp.json()) as { approval: { status: string } }
    expect(rejectBody.approval.status).toBe('REJECTED')

    // 刷新页面，验证拒绝后不崩溃，REJECTED 状态可见
    await page.reload()
    await expect(page.getByText('已拒绝', { exact: true }).first()).toBeVisible({ timeout: 10_000 })

    console.log('[golden-path-v1] Test 3 PASS: approval rejected without crash')
  })

  // ─── 测试 4: 失败恢复链路 ─────────────────────────────────

  test('Test 4: 失败恢复链路 - API 层创建项目、验证 recovery snapshot 和 checkpoint', async ({
    page,
  }) => {
    // 先导航到首页，确保后续 API 请求有 valid referer
    await page.goto('/')

    // 通过 golden-path API 创建项目
    const { project } = await seedGoldenPathProject(page, 'Recovery E2E Test')
    console.log(`[golden-path-v1] Created project ${project.id} for recovery test`)

    // Step 1: 获取 recovery snapshot，验证有任务和审批数据
    const snapshotResp = await page.request.get(
      `/api/projects/${encodeURIComponent(project.id)}/recovery`,
    )
    expect(snapshotResp.ok()).toBeTruthy()
    const snapshotBody = (await snapshotResp.json()) as {
      snapshot: {
        taskCounts: Record<string, number>
        approvalCounts: Record<string, number>
      }
    }
    expect(snapshotBody.snapshot).toBeTruthy()
    // 验证有任务数据（golden-path 创建了 3 个任务）
    const totalTasks = Object.values(snapshotBody.snapshot.taskCounts).reduce(
      (sum, count) => sum + count,
      0,
    )
    expect(totalTasks).toBeGreaterThanOrEqual(3)
    console.log(`[golden-path-v1] Recovery snapshot shows ${totalTasks} tasks`)

    // Step 2: 通过 recovery API 创建 checkpoint
    const checkpointResp = await page.request.post(
      `/api/projects/${encodeURIComponent(project.id)}/recovery`,
      {
        data: {
          action: 'checkpoint',
          label: 'e2e-recovery-checkpoint',
          summary: 'E2E golden path v1 recovery test checkpoint',
          createdBy: 'e2e-operator',
        },
      },
    )
    expect(checkpointResp.ok()).toBeTruthy()
    const checkpointBody = (await checkpointResp.json()) as {
      checkpoint: { id: string; label: string }
    }
    expect(checkpointBody.checkpoint?.id).toBeTruthy()
    expect(checkpointBody.checkpoint?.label).toBe('e2e-recovery-checkpoint')
    console.log(
      `[golden-path-v1] Recovery checkpoint created: ${checkpointBody.checkpoint.id}`,
    )

    // Step 3: 再次获取 snapshot，验证 checkpoint 存在
    const updatedResp = await page.request.get(
      `/api/projects/${encodeURIComponent(project.id)}/recovery`,
    )
    expect(updatedResp.ok()).toBeTruthy()
    const updatedBody = (await updatedResp.json()) as {
      checkpoints: Array<{ id: string; label: string }>
    }
    const foundCheckpoint = updatedBody.checkpoints?.some(
      (cp) => cp.label === 'e2e-recovery-checkpoint',
    )
    expect(foundCheckpoint).toBeTruthy()
    console.log('[golden-path-v1] Test 4 PASS: recovery API works with checkpoints')
  })
})

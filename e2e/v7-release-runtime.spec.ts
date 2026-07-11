import { expect, test } from '@playwright/test'

import { seedV7RuntimeSurface } from './v7-release-surface.shared'

test.describe('V7 release runtime', () => {
  let seededRuntimeIds: { sourceTrustDomainId: string; targetTrustDomainId: string } | null = null

  test.beforeEach(() => {
    seededRuntimeIds = seedV7RuntimeSurface()
  })

  test('runtime-backed capability pages reflect live API data', async ({ page }) => {
    await page.goto('/v7')
    await page.goto('/v7/capabilities')

    await page.goto('/v7/capabilities/agent-cards')
    await expect(page.getByRole('heading', { name: 'Agent Cards', exact: true })).toBeVisible()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'API endpoint: /api/agents' }),
    ).toBeVisible()
    await expect(page.getByText('Orchestrator', { exact: true })).toBeVisible()
    await expect(page.getByText('PM 小灰', { exact: true })).toBeVisible()

    await page.goto('/v7/capabilities/trust-contract')
    await expect(page.getByRole('heading', { name: 'Trust Contract', exact: true })).toBeVisible()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'API endpoint: /api/v7/trust-contract' }),
    ).toBeVisible()
    await expect(page.getByText('2 live record(s)')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Partner Mesh Contract', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Target Trust Override', exact: true })).toBeVisible()
    await expect(page.getByText('Browser validation override')).toBeVisible()

    await page.goto('/v7/capabilities/global-event-fabric')
    await expect(page.getByRole('heading', { name: 'Global Event Fabric', exact: true })).toBeVisible()
    await expect(page.getByText('/api/v7/global-event-fabric')).toBeVisible()
    await expect(page.getByText('3 live record(s)')).toBeVisible()
    await expect(page.getByText('broadcast · Browser Validation Broadcast')).toBeVisible()
    await expect(page.getByText('replayed · project')).toBeVisible()

    await page.goto('/v7/capabilities/protocol-hub')
    await expect(page.getByRole('heading', { name: 'Protocol Hub', exact: true })).toBeVisible()
    await expect(page.getByText('/api/v7/protocol-hub')).toBeVisible()
    await expect(page.getByText('Browser Validation Partner')).toBeVisible()
    await expect(page.getByText('ready')).toBeVisible()

    await page.goto('/v7/capabilities/trust-domains')
    await expect(page.getByRole('heading', { name: 'Trust Domains', exact: true })).toBeVisible()
    await expect(page.getByText('/api/v7/trust-domains')).toBeVisible()
    await expect(page.getByText('2 live record(s)')).toBeVisible()
    await expect(page.getByText('Browser Validation Target Trust')).toBeVisible()
    await expect(page.getByText('workload/browser-validation-target')).toBeVisible()

    await page.goto('/v7/capabilities/protocol-lab')
    await expect(page.getByRole('heading', { name: 'Protocol Lab', exact: true })).toBeVisible()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'API endpoint: /api/v7/protocol-lab' }),
    ).toBeVisible()
    await expect(page.getByText('2 live record(s)').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'A2A handshake conformance', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'MCP stream backpressure', exact: true })).toBeVisible()
    await expect(page.getByText('verified', { exact: true })).toBeVisible()
    await expect(page.getByText('in-flight', { exact: true })).toBeVisible()

    await page.goto('/v7/capabilities/multi-cluster')
    await expect(page.getByRole('heading', { name: 'Multi-Cluster', exact: true })).toBeVisible()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'API endpoint: /api/v7/multi-cluster' }),
    ).toBeVisible()
    await expect(page.getByText('2 live record(s)', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Primary AP Cluster', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Secondary EU Cluster', exact: true })).toBeVisible()
    await expect(page.getByText('drifted', { exact: true })).toBeVisible()
    await expect(page.getByText('ready', { exact: true })).toBeVisible()

    await page.goto('/v7/capabilities/auto-router')
    await expect(page.getByRole('heading', { name: 'Auto Router', exact: true })).toBeVisible()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'API endpoint: /api/v7/auto-router' }),
    ).toBeVisible()
    await expect(page.getByText('2 live record(s)').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Browser Validation Source Trust → Browser Validation Target Trust', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Browser Validation Target Trust → Browser Validation Source Trust', exact: true })).toBeVisible()
    await expect(page.getByText('auto-enabled', { exact: true })).toBeVisible()
    await expect(page.getByText('manual override', { exact: true })).toBeVisible()
    await expect(page.getByText('Evaluation confidence dropped below threshold')).toBeVisible()

    await page.goto('/v7/capabilities/federated-mesh')
    await expect(page.getByRole('heading', { name: 'Federated Mesh', exact: true })).toBeVisible()
    await expect(page.getByText('/api/v7/federated-mesh')).toBeVisible()
    await expect(page.getByText('2 live record(s)')).toBeVisible()
    await expect(page.getByText('browser validation route established')).toBeVisible()
    expect(seededRuntimeIds).not.toBeNull()
    await expect(page.getByText(seededRuntimeIds!.sourceTrustDomainId)).toBeVisible()
    await expect(page.getByText(seededRuntimeIds!.targetTrustDomainId)).toBeVisible()

    await page.goto('/v7/capabilities/settlement')
    await expect(page.getByRole('heading', { name: 'Partner Billing', exact: true })).toBeVisible()
    await expect(page.getByText('/api/v7/settlement')).toBeVisible()
    await expect(page.getByText('Browser Validation Partner')).toBeVisible()
    await expect(page.getByText('browser-validation-evidence')).toBeVisible()

    await page.goto('/v7/capabilities/trusted-marketplace')
    await expect(page.getByRole('heading', { name: 'Trusted Marketplace', exact: true })).toBeVisible()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'API endpoint: /api/v7/trusted-marketplace' }),
    ).toBeVisible()
    await expect(page.getByText('2 live record(s)', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Browser Validation Connector Pack', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Partner Adapter Draft', exact: true })).toBeVisible()
    await expect(page.getByText('Revoked after signature rotation and certification review.', { exact: true })).toBeVisible()

    await page.goto('/v7/capabilities/sovereign-data')
    await expect(page.getByRole('heading', { name: 'Sovereign Data', exact: true })).toBeVisible()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'API endpoint: /api/v7/sovereign-data' }),
    ).toBeVisible()
    await expect(page.getByText('2 live record(s)', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Artifacts', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Attachments', exact: true })).toBeVisible()
    await expect(page.getByText('approval-gated', { exact: true })).toBeVisible()
    await expect(page.getByText('automatic', { exact: true })).toBeVisible()
  })
})

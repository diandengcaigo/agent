import path from 'node:path'

import { defineConfig, devices } from '@playwright/test'

/** E2E 专用隔离数据目录（AGENTHUB_DATA_DIR），与 global-setup 共用同一路径。 */
export const E2E_DATA_DIR = path.resolve('.agenthub-data-e2e')

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1, // SQLite 单文件 + 全局 SSE，串行避免相互干扰
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL: 'http://localhost:3000',
    extraHTTPHeaders: { Origin: 'http://localhost:3000' },
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.AGENTHUB_E2E_BROWSER_CHANNEL
          ? { channel: process.env.AGENTHUB_E2E_BROWSER_CHANNEL }
          : {}),
      },
    },
  ],
  webServer: {
    // The release pipeline builds first; E2E then seeds an isolated database
    // and exercises that immutable production route manifest.
    command:
      'pnpm exec tsx e2e/global-teardown.ts && pnpm sqlite:ensure:node && pnpm exec tsx e2e/global-setup.ts && pnpm exec next start',
    url: 'http://localhost:3000/api/platform',
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      AGENTHUB_DATA_DIR: E2E_DATA_DIR,
      AGENTHUB_V8_FEATURES: [
        process.env.AGENTHUB_V8_FEATURES,
        'federationEnabled=true',
        'federationPartnerOnboarding=true',
        'federationBoundaryEnforcement=true',
        'federationCredentialIssuance=true',
        'federationEvidencePackage=true',
        'complianceEnabled=true',
        'complianceReplay=true',
        'complianceEvidencePackage=true',
        'compliancePolicyAuthoring=false',
        'workspaceEnabled=true',
        'workspaceApprovals=true',
        'workspaceArtifacts=true',
        'workspaceRecovery=true',
        'workspaceTimeline=true',
        'skillsEnabled=true',
        'industryPacksEnabled=true',
        'industryPacksInstallation=true',
        'industryPacksUpgrade=false',
        'industryPacksExternalImport=false',
      ]
        .filter(Boolean)
        .join(','),
      AGENTHUB_COMPLIANCE_WORKSPACE_CLEAN: 'true',
      AGENTHUB_COMPLIANCE_DIFF_CHECK_PASS: 'true',
      AGENTHUB_V9_GATE_OVERRIDES: 'true',
      AGENTHUB_V9_FEATURES: '',
      AUTH_SECRET: 'agenthub-e2e-auth-secret',
      NEXTAUTH_SECRET: 'agenthub-e2e-auth-secret',
      // The deterministic suite exercises dense local UI polling. Provider smoke
      // remains isolated and production/dev rate limiting keeps its default.
      AGENTHUB_PROXY_MAX_REQUESTS: '0',
    },
  },
})

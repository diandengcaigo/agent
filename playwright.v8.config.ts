import path from 'node:path'

import { defineConfig, devices } from '@playwright/test'

export const E2E_DATA_DIR = path.resolve('.agenthub-data-e2e')

export default defineConfig({
  testDir: 'e2e',
  testMatch: /v8-(commercialization|federation-partner-onboarding|federation-runtime|industry-packs|release-smoke)\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL: 'http://localhost:3100',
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
    command: 'corepack pnpm sqlite:ensure:node && node node_modules/next/dist/bin/next dev --port 3100',
    url: 'http://localhost:3100/',
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      PORT: '3100',
      AGENTHUB_DATA_DIR: E2E_DATA_DIR,
      AGENTHUB_V8_FEATURES: [
        process.env.AGENTHUB_V8_FEATURES,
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
        'commercializationEnabled=true',
        'commercializationWrites=true',
        'federationEnabled=true',
        'federationPartnerOnboarding=true',
        'federationBoundaryEnforcement=true',
        'federationCredentialIssuance=true',
        'federationEvidencePackage=true',
      ]
        .filter(Boolean)
        .join(','),
    },
  },
})

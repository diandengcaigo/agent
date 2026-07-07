#!/usr/bin/env node

/**
 * generate-demo-screenshots.mjs
 *
 * AgentHub V3 Demo Screenshot Generator
 * Uses Playwright to automatically capture screenshots of key pages.
 *
 * Usage:
 *   1. Start AgentHub dev server:  corepack pnpm dev
 *   2. Run this script:            node scripts/generate-demo-screenshots.mjs
 *
 * Output:  public/images/screenshot-*.png
 *
 * Prerequisites:
 *   - AgentHub dev server running at http://localhost:3000
 *   - Playwright installed (pnpm exec playwright install chromium)
 *   - A test project with tasks, approvals, and artifacts available
 */

import { chromium } from 'playwright';
import { resolve, dirname } from 'path';
import { mkdir, writeFile } from 'fs/promises';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const OUTPUT_DIR = resolve(REPO_ROOT, 'public', 'images');
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

// Default test credentials – update these to match your environment
const AUTH_EMAIL = process.env.AUTH_EMAIL || 'admin@agenthub.dev';
const AUTH_PASSWORD = process.env.AUTH_PASSWORD || 'admin123';

// Test project ID – override with NEXT_PUBLIC_E2E_PROJECT_ID or discover dynamically
const PROJECT_ID = process.env.E2E_PROJECT_ID || null;

const SCREENSHOTS = [
  {
    name: 'screenshot-login',
    label: 'Login Page',
    path: '/auth/login',
    waitSelector: 'button:has-text("Sign in"), button:has-text("Login"), form',
    beforeCapture: async (page) => {
      await page.waitForTimeout(1000);
    },
  },
  {
    name: 'screenshot-projects',
    label: 'Project List',
    path: '/projects',
    waitSelector: 'main, [data-testid="project-list"], .projects-page',
    beforeCapture: async (page) => {
      await page.waitForTimeout(1500);
    },
  },
  {
    name: 'screenshot-timeline',
    label: 'Run Timeline',
    path: () => `/projects/${PROJECT_ID || 'demo'}/tasks`,
    waitSelector: 'main, [data-testid="task-list"], .tasks-page',
    beforeCapture: async (page) => {
      await page.waitForTimeout(1500);
    },
  },
  {
    name: 'screenshot-approval',
    label: 'Approval Page',
    path: () => `/projects/${PROJECT_ID || 'demo'}/approvals`,
    waitSelector: 'main, [data-testid="approval-list"], .approvals-page',
    beforeCapture: async (page) => {
      await page.waitForTimeout(1500);
    },
  },
  {
    name: 'screenshot-artifact',
    label: 'Artifact Page',
    path: () => `/projects/${PROJECT_ID || 'demo'}/artifacts`,
    waitSelector: 'main, [data-testid="artifact-list"], .artifacts-page',
    beforeCapture: async (page) => {
      await page.waitForTimeout(1500);
    },
  },
];

async function login(page) {
  const loginUrl = `${BASE_URL}/auth/login`;
  console.log(`  → Navigating to login: ${loginUrl}`);
  await page.goto(loginUrl, { waitUntil: 'networkidle' });

  // Try email/password login
  const emailInput = await page.$('input[type="email"], input[name="email"]');
  if (emailInput) {
    await emailInput.fill(AUTH_EMAIL);
    const passwordInput = await page.$('input[type="password"]');
    if (passwordInput) {
      await passwordInput.fill(AUTH_PASSWORD);
    }
    const submitBtn = await page.$('button[type="submit"]');
    if (submitBtn) {
      await submitBtn.click();
      await page.waitForTimeout(2000);
      return true;
    }
  }

  // If no login form found, we might already be logged in
  const currentUrl = page.url();
  if (!currentUrl.includes('/auth/')) {
    console.log('  → Already authenticated, skipping login');
    return true;
  }

  console.log('  → No email/password form found, trying GitHub OAuth link...');
  const githubBtn = await page.$('a:has-text("GitHub"), button:has-text("GitHub")');
  if (githubBtn) {
    console.log('  → GitHub OAuth requires manual interaction – screenshot will show login page');
    return false;
  }

  console.log('  → Could not authenticate automatically – screenshot will show login page');
  return false;
}

async function discoverProjectId(page) {
  console.log('\n  → Attempting to discover a test project...');
  await page.goto(`${BASE_URL}/projects`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Look for project links
  const projectLinks = await page.$$('a[href*="/projects/"]');
  for (const link of projectLinks) {
    const href = await link.getAttribute('href');
    if (href) {
      const match = href.match(/\/projects\/([a-f0-9-]+)/);
      if (match) {
        console.log(`  → Found project: ${match[1]}`);
        return match[1];
      }
    }
  }

  // Try API
  try {
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/projects');
      const data = await res.json();
      return data;
    });
    const projects = Array.isArray(response) ? response : response?.projects || [];
    if (projects.length > 0) {
      const id = projects[0].id || projects[0].projectId;
      console.log(`  → Found project via API: ${id}`);
      return id;
    }
  } catch (e) {
    console.log('  → API discovery failed:', e.message);
  }

  console.log('  → No project found, using fallback "demo"');
  return 'demo';
}

async function main() {
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║   AgentHub V3 Demo Screenshot Generator         ║');
  console.log('╚══════════════════════════════════════════════════╝\n');

  // Ensure output directory exists
  await mkdir(OUTPUT_DIR, { recursive: true });
  console.log(`Output directory: ${OUTPUT_DIR}\n`);

  // Launch browser
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
  });

  const page = await context.newPage();

  try {
    // Step 1: Authenticate
    console.log('[1/6] Authenticating...');
    const authenticated = await login(page);

    if (!authenticated) {
      console.log('  → Continuing with unauthenticated session (screenshots may show login gate)');
    }

    // Step 2: Auto-discover project ID if not set
    if (!PROJECT_ID) {
      const discoveredId = await discoverProjectId(page);
      // Update paths for screenshots that need a project ID
      for (const shot of SCREENSHOTS) {
        if (typeof shot.path === 'function') {
          const originalPath = shot.path;
          shot.path = () => `/projects/${discoveredId}${originalPath().split('/projects/')[1]?.replace(/^[^/]+/, '') || '/tasks'}`;
        }
      }
    }

    // Step 3: Capture screenshots
    console.log('\n[2/6] Capturing screenshots...\n');

    for (let i = 0; i < SCREENSHOTS.length; i++) {
      const shot = SCREENSHOTS[i];
      const stepNum = i + 2;
      const urlPath = typeof shot.path === 'function' ? shot.path() : shot.path;
      const fullUrl = `${BASE_URL}${urlPath}`;

      console.log(`  [${stepNum}/6] ${shot.label}`);
      console.log(`         URL: ${fullUrl}`);

      try {
        await page.goto(fullUrl, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(500);

        // Wait for the page content selector
        if (shot.waitSelector) {
          try {
            await page.waitForSelector(shot.waitSelector, { timeout: 10000 });
          } catch {
            console.log(`  ⚠  Selector "${shot.waitSelector}" not found, capturing anyway`);
          }
        }

        // Execute pre-capture hook
        if (shot.beforeCapture) {
          await shot.beforeCapture(page);
        }

        // Capture screenshot
        const outputPath = resolve(OUTPUT_DIR, `${shot.name}.png`);
        await page.screenshot({
          path: outputPath,
          fullPage: false,
        });
        console.log(`  ✓ Saved: ${outputPath}`);
      } catch (err) {
        console.error(`  ✗ Failed to capture ${shot.name}: ${err.message}`);
        // Save error screenshot
        try {
          const errorPath = resolve(OUTPUT_DIR, `${shot.name}-error.png`);
          await page.screenshot({ path: errorPath });
          console.log(`  → Error screenshot saved: ${errorPath}`);
        } catch { /* ignore */ }
      }
      console.log('');
    }

    // Step 4: Generate index file
    console.log('[7/6] Generating screenshot index...\n');
    const indexPath = resolve(OUTPUT_DIR, 'screenshots.json');
    const manifest = SCREENSHOTS.map((shot) => ({
      name: shot.name,
      label: shot.label,
      file: `${shot.name}.png`,
      description: shot.waitSelector || '',
    }));
    await writeFile(indexPath, JSON.stringify(manifest, null, 2));
    console.log(`  ✓ Screenshot manifest: ${indexPath}`);

    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║   All screenshots captured successfully!       ║');
    console.log('╚══════════════════════════════════════════════════╝');
  } catch (err) {
    console.error('\n✗ Fatal error:', err.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main();

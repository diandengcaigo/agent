/**
 * @agenthub/web-fetch — Example plugin: URL fetching via network permission.
 *
 * Demonstrates a low-risk plugin with a single 'network' permission.
 * Exposes a `fetchUrl(url)` tool that fetches a remote URL and returns its text content.
 */

import { RiskLevel, type PluginManifest } from '../plugin-manifest'

// ── Manifest ──────────────────────────────────────────────────────────────────

export const manifest: PluginManifest = {
  name: '@agenthub/web-fetch',
  version: '0.1.0',
  description: 'Fetch remote URLs and return their text content. Low-risk network plugin.',
  author: 'agenthub',
  permissions: ['network'],
  riskLevel: RiskLevel.Low,
  entrypoint: 'src/server/plugin/examples/web-fetch-plugin.ts',
  hooks: {
    onActivate: 'Plugin ready — fetchUrl(url) is available.',
  },
}

// ── Tool implementation ───────────────────────────────────────────────────────

/**
 * Fetch a URL and return the response body as text.
 * Requires the 'network' permission declared in the manifest.
 */
export async function fetchUrl(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`fetchUrl failed: ${response.status} ${response.statusText}`)
  }
  return response.text()
}

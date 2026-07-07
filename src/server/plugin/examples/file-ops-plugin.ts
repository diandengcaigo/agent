/**
 * @agenthub/file-ops — Example plugin: file read/write operations.
 *
 * Demonstrates a medium-risk plugin with 'fs_read' and 'fs_write' permissions.
 * Exposes `readFile(path)` and `writeFile(path, content)` tools.
 */

import { RiskLevel, type PluginManifest } from '../plugin-manifest'
import * as fs from 'fs/promises'

// ── Manifest ──────────────────────────────────────────────────────────────────

export const manifest: PluginManifest = {
  name: '@agenthub/file-ops',
  version: '0.1.0',
  description:
    'Read and write files on the local filesystem. Medium-risk plugin requiring fs_read and fs_write permissions.',
  author: 'agenthub',
  permissions: ['fs_read', 'fs_write'],
  riskLevel: RiskLevel.Medium,
  entrypoint: 'src/server/plugin/examples/file-ops-plugin.ts',
  hooks: {
    onActivate: 'Plugin ready — readFile(path) and writeFile(path, content) are available.',
  },
}

// ── Tool implementations ──────────────────────────────────────────────────────

/**
 * Read a file from the local filesystem and return its contents as a UTF-8 string.
 * Requires 'fs_read' permission.
 */
export async function readFile(path: string): Promise<string> {
  const content = await fs.readFile(path, 'utf-8')
  return content
}

/**
 * Write content to a file on the local filesystem.
 * Requires 'fs_write' permission.
 */
export async function writeFile(path: string, content: string): Promise<void> {
  await fs.writeFile(path, content, 'utf-8')
}

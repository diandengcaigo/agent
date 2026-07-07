/**
 * @agenthub/git — Example plugin: Git repository operations.
 *
 * Demonstrates a high-risk plugin with 'bash' and 'network' permissions.
 * Exposes `gitExec(args)` to run arbitrary git commands and
 * `cloneRepo(url, dest)` to clone remote repositories.
 *
 * WARNING: This plugin executes shell commands and should only be
 * installed in trusted environments with user approval.
 */

import { RiskLevel, type PluginManifest } from '../plugin-manifest'
import { execSync } from 'child_process'

// ── Manifest ──────────────────────────────────────────────────────────────────

export const manifest: PluginManifest = {
  name: '@agenthub/git',
  version: '0.1.0',
  description:
    'Execute Git commands and clone repositories. High-risk plugin requiring bash and network permissions.',
  author: 'agenthub',
  permissions: ['bash', 'network'],
  riskLevel: RiskLevel.High,
  entrypoint: 'src/server/plugin/examples/git-plugin.ts',
  hooks: {
    onActivate: 'Plugin ready — gitExec(args) and cloneRepo(url, dest) are available.',
  },
}

// ── Tool implementations ──────────────────────────────────────────────────────

/**
 * Execute a git command with the given arguments.
 * Requires 'bash' permission.
 */
export function gitExec(args: string[]): string {
  const cmd = `git ${args.join(' ')}`
  return execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 })
}

/**
 * Clone a remote git repository to a local destination path.
 * Requires both 'bash' and 'network' permissions.
 */
export function cloneRepo(url: string, dest: string): string {
  const cmd = `git clone ${url} ${dest}`
  return execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 })
}

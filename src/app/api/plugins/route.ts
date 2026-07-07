/**
 * Plugin Management API — V4 Alpha.1 MVP
 *
 * Exposes REST endpoints for plugin lifecycle management:
 * - POST   /api/plugins/install   — Install (register) a plugin
 * - GET    /api/plugins/list      — List all registered plugins
 * - DELETE /api/plugins/uninstall — Uninstall (deactivate) a plugin
 *
 * Uses the in-memory PluginRegistry singleton. In production this would be
 * backed by a database.
 */

import { NextRequest, NextResponse } from 'next/server'
import { defaultRegistry } from '../../../server/plugin/plugin-registry'
import { type PluginManifest } from '../../../server/plugin/plugin-manifest'

// ── POST /api/plugins/install ────────────────────────────────────────────────

/**
 * Install (register) a plugin by providing its manifest.
 *
 * Request body (JSON):
 * ```json
 * {
 *   "manifest": { ...PluginManifest }
 * }
 * ```
 *
 * Responses:
 * - 200: Plugin installed successfully
 * - 400: Invalid manifest
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json()
    const manifest = body.manifest as unknown

    const result = defaultRegistry.registerPlugin(manifest)

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 },
      )
    }

    return NextResponse.json(
      {
        success: true,
        plugin: result.plugin,
      },
      { status: 200 },
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: `Failed to parse request: ${message}` },
      { status: 400 },
    )
  }
}

// ── GET /api/plugins/list ────────────────────────────────────────────────────

/**
 * List all registered plugins, optionally filtered by active status.
 *
 * Query parameters:
 * - activeOnly (optional): 'true' to return only active plugins
 *
 * Responses:
 * - 200: Array of registered plugins
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const activeOnly = searchParams.get('activeOnly') === 'true'

  const plugins = defaultRegistry.listPlugins(activeOnly)
  const stats = defaultRegistry.getStats()

  return NextResponse.json({
    success: true,
    plugins,
    stats,
  })
}

// ── DELETE /api/plugins/uninstall ────────────────────────────────────────────

/**
 * Uninstall (deactivate) a plugin by name.
 *
 * Query parameters:
 * - name: The plugin name to uninstall
 *
 * Responses:
 * - 200: Plugin uninstalled
 * - 404: Plugin not found
 */
export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const name = searchParams.get('name')

  if (!name) {
    return NextResponse.json(
      { success: false, error: 'Query parameter "name" is required' },
      { status: 400 },
    )
  }

  const removed = defaultRegistry.uninstallPlugin(name)

  if (!removed) {
    return NextResponse.json(
      { success: false, error: `Plugin "${name}" not found` },
      { status: 404 },
    )
  }

  return NextResponse.json({
    success: true,
    message: `Plugin "${name}" uninstalled`,
    stats: defaultRegistry.getStats(),
  })
}

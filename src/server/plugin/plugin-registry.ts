import {
  type PluginManifest,
  type ValidationResult,
  validateManifest,
} from './plugin-manifest'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface RegisteredPlugin {
  /** The validated manifest. */
  manifest: PluginManifest
  /** ISO-8601 timestamp of registration. */
  registeredAt: string
  /** Whether the plugin is currently active. */
  active: boolean
}

export interface RegistryStats {
  total: number
  active: number
  byRiskLevel: Record<string, number>
}

// ── In-memory registry ────────────────────────────────────────────────────────

/**
 * PluginRegistry is an in-memory registry for plugin manifests.
 *
 * This is a POC implementation — in production the registry would be backed
 * by PostgreSQL (or similar) with versioning, dependency resolution, and
 * marketplace sync.
 */
export class PluginRegistry {
  private plugins: Map<string, RegisteredPlugin> = new Map()

  // ── Register ──────────────────────────────────────────────────────────────

  /**
   * Register a plugin by its manifest.
   * Validates the manifest before inserting; returns a `ValidationResult`.
   */
  registerPlugin(
    manifest: unknown,
  ): ValidationResult<PluginManifest> & { plugin?: RegisteredPlugin } {
    const validation = validateManifest(manifest)
    if (!validation.success) {
      return validation
    }

    const data = validation.data
    const plugin: RegisteredPlugin = {
      manifest: data,
      registeredAt: new Date().toISOString(),
      active: true,
    }

    this.plugins.set(data.name, plugin)
    return { success: true, data, plugin }
  }

  // ── Get ───────────────────────────────────────────────────────────────────

  /**
   * Retrieve a registered plugin by name.
   * Returns `undefined` if the plugin is not found.
   */
  getPlugin(name: string): RegisteredPlugin | undefined {
    return this.plugins.get(name)
  }

  // ── List ──────────────────────────────────────────────────────────────────

  /**
   * Return all registered plugins (optionally filtered by active status).
   */
  listPlugins(activeOnly = false): RegisteredPlugin[] {
    const all = Array.from(this.plugins.values())
    return activeOnly ? all.filter((p) => p.active) : all
  }

  // ── Uninstall ──────────────────────────────────────────────────────────────

  /**
   * Soft-uninstall a plugin by marking it inactive.
   * Returns `true` if the plugin existed, `false` otherwise.
   */
  uninstallPlugin(name: string): boolean {
    const plugin = this.plugins.get(name)
    if (!plugin) return false
    plugin.active = false
    return true
  }

  // ── Stats ─────────────────────────────────────────────────────────────────

  /**
   * Return aggregate statistics about the registry.
   */
  getStats(): RegistryStats {
    const all = this.listPlugins()
    const byRiskLevel: Record<string, number> = {}

    for (const p of all) {
      const rl = p.manifest.riskLevel
      byRiskLevel[rl] = (byRiskLevel[rl] ?? 0) + 1
    }

    return {
      total: all.length,
      active: all.filter((p) => p.active).length,
      byRiskLevel,
    }
  }
}

// ── Singleton export ──────────────────────────────────────────────────────────

/** Convenience singleton for app-wide use. */
export const defaultRegistry = new PluginRegistry()

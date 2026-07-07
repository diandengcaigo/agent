import { z } from 'zod'

// ── Permission types ──────────────────────────────────────────────────────────

/** Granular capability a plugin can request. */
export type Permission =
  | 'fs_read'
  | 'fs_write'
  | 'bash'
  | 'network'
  | 'mcp'
  | 'env_read'

// ── Risk levels ───────────────────────────────────────────────────────────────

/** Security risk level assigned to a plugin based on its declared permissions. */
export enum RiskLevel {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Critical = 'critical',
}

// ── Hooks ─────────────────────────────────────────────────────────────────────

/** Lifecycle hooks a plugin can declare. */
export interface PluginHook {
  /** Runs after plugin is installed. */
  onInstall?: string
  /** Runs before plugin is uninstalled. */
  onUninstall?: string
  /** Runs when the plugin version is upgraded. */
  onUpgrade?: string
  /** Runs when a Run using this plugin starts. */
  onActivate?: string
  /** Runs when a Run using this plugin finishes. */
  onDeactivate?: string
}

// ── Manifest ──────────────────────────────────────────────────────────────────

/**
 * PluginManifest describes a plugin's identity, capabilities, and security
 * posture. It is the primary input for registration and validation.
 */
export interface PluginManifest {
  /** Globally unique plugin name (kebab-case, ≤64 chars). */
  name: string
  /** SemVer 2.0 version string. */
  version: string
  /** Human-readable description. */
  description: string
  /** Plugin author identifier (name or email). */
  author: string
  /** Declared permissions (minimal principle enforced at runtime). */
  permissions: Permission[]
  /** Computed or declared risk level. */
  riskLevel: RiskLevel
  /** Module entrypoint path relative to plugin root. */
  entrypoint: string
  /** Optional lifecycle hooks. */
  hooks?: PluginHook
}

// ── Zod schemas ───────────────────────────────────────────────────────────────

export const PermissionSchema = z.enum([
  'fs_read',
  'fs_write',
  'bash',
  'network',
  'mcp',
  'env_read',
])

export const RiskLevelSchema = z.nativeEnum(RiskLevel)

export const PluginHookSchema = z.object({
  onInstall: z.string().optional(),
  onUninstall: z.string().optional(),
  onUpgrade: z.string().optional(),
  onActivate: z.string().optional(),
  onDeactivate: z.string().optional(),
})

export const PluginManifestSchema = z.object({
  name: z.string().trim().min(1).max(64),
  version: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^\d+\.\d+\.\d+/, 'version must be a valid semver (e.g. 1.2.3)'),
  description: z.string().trim().min(1).max(1000),
  author: z.string().trim().min(1).max(128),
  permissions: z.array(PermissionSchema).default([]),
  riskLevel: RiskLevelSchema.default(RiskLevel.Low),
  entrypoint: z.string().trim().min(1),
  hooks: PluginHookSchema.optional(),
}) satisfies z.ZodType<PluginManifest>

// ── Validation helper ─────────────────────────────────────────────────────────

export interface ValidationSuccess<T> {
  success: true
  data: T
}

export interface ValidationError {
  success: false
  error: string
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationError

/**
 * Validate an arbitrary value against the PluginManifest schema.
 * Returns a discriminated union — check `result.success` before accessing `data` or `error`.
 *
 * @example
 * const result = validateManifest(raw)
 * if (result.success) {
 *   // result.data is a valid PluginManifest
 * } else {
 *   console.error(result.error)
 * }
 */
export function validateManifest(
  manifest: unknown,
): ValidationResult<PluginManifest> {
  const result = PluginManifestSchema.safeParse(manifest)
  if (result.success) {
    return { success: true, data: result.data as PluginManifest }
  }
  return { success: false, error: result.error.message }
}

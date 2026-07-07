/**
 * V4 Plugin Marketplace — POC-1
 *
 * Core plugin subsystem: manifest validation, in-memory registry,
 * and sandbox execution with permission/risk gating.
 */

export {
  // Types
  type Permission,
  type PluginManifest,
  type PluginHook,
  type ValidationResult,
  type ValidationSuccess,
  type ValidationError,
  // Enums
  RiskLevel,
  // Validation
  validateManifest,
  // Zod schemas (for external use / extension)
  PermissionSchema,
  RiskLevelSchema,
  PluginHookSchema,
  PluginManifestSchema,
} from './plugin-manifest'

export {
  // Class
  PluginRegistry,
  // Types
  type RegisteredPlugin,
  type RegistryStats,
  // Singleton
  defaultRegistry,
} from './plugin-registry'

export {
  // Class
  PluginSandbox,
  // Types
  type AuditEvent,
  type ToolCallRequest,
  type ApprovalDecision,
  // Utilities
  computeRiskLevel,
  // Singleton
  defaultSandbox,
} from './plugin-sandbox'

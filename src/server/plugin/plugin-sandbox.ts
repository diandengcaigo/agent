import { RiskLevel, type Permission, type PluginManifest } from './plugin-manifest'
import { defaultRegistry } from './plugin-registry'
import { toolRegistry } from '../tools/registry'
import type { ToolContext } from '../tools/types'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AuditEvent {
  timestamp: string
  pluginName: string
  toolName: string
  action: 'execute' | 'reject' | 'pending_approval' | 'approved' | 'denied'
  reason?: string
  riskLevel: RiskLevel
}

export interface ToolCallRequest {
  pluginName: string
  toolName: string
  args: Record<string, unknown>
}

export type ApprovalDecision = 'approved' | 'denied'

// ── Risk thresholds ───────────────────────────────────────────────────────────

/** Permissions that are considered high risk when combined. */
const HIGH_RISK_PERMISSIONS: Set<Permission> = new Set<Permission>([
  'bash',
  'network',
  'env_read',
])

const CRITICAL_PERMISSIONS: Set<Permission> = new Set<Permission>(['bash'])

/**
 * Compute a risk level from the declared permissions.
 * This is a heuristic used when the manifest does not declare a risk level,
 * or as a cross-check against a declared level.
 */
export function computeRiskLevel(permissions: Permission[]): RiskLevel {
  const hasCritical = permissions.some((p) => CRITICAL_PERMISSIONS.has(p))
  if (hasCritical) return RiskLevel.Critical

  const highCount = permissions.filter((p) => HIGH_RISK_PERMISSIONS.has(p)).length
  if (highCount >= 2) return RiskLevel.High
  if (highCount === 1) return RiskLevel.Medium

  if (permissions.length === 0) return RiskLevel.Low
  return RiskLevel.Low
}

// ── PluginSandbox ─────────────────────────────────────────────────────────────

/**
 * PluginSandbox wraps the execution of plugin tool calls with permission
 * checks, risk-level-based approval gating, and audit logging.
 *
 * The sandbox validates permissions and risk, then dispatches to registered
 * tool handlers using either the supplied runtime context or a synthetic one.
 * A full WASM/Docker host sandbox can be layered on later without changing
 * the external API.
 */
export class PluginSandbox {
  private registry: typeof defaultRegistry
  private auditLog: AuditEvent[] = []
  /** Callback invoked when a high-risk operation needs approval. */
  private approvalCallback:
    | ((event: AuditEvent) => Promise<ApprovalDecision>)
    | null = null

  constructor(registry?: typeof defaultRegistry) {
    this.registry = registry ?? defaultRegistry
  }

  // ── Approval callback ────────────────────────────────────────────────────

  /**
   * Set an external approval callback. When a high-risk operation is detected,
   * the sandbox calls this callback and waits for a decision.
   */
  setApprovalCallback(
    cb: (event: AuditEvent) => Promise<ApprovalDecision>,
  ): void {
    this.approvalCallback = cb
  }

  // ── Execute tool call ────────────────────────────────────────────────────

  /**
   * Execute a tool call for a plugin, subject to:
   * 1. Plugin existence and active status
   * 2. Permission checks
   * 3. High-risk operation gating (approval)
   * 4. Audit logging
   *
   * Returns the (simulated) execution result or a rejection reason.
   */
  async executeToolCall(
    pluginName: string,
    toolName: string,
    args: Record<string, unknown>,
    context?: Partial<ToolContext>,
  ): Promise<{ success: boolean; data?: unknown; reason?: string }> {
    // 1. Resolve plugin
    const plugin = this.registry.getPlugin(pluginName)
    if (!plugin) {
      return { success: false, reason: `Plugin "${pluginName}" not found` }
    }
    if (!plugin.active) {
      return {
        success: false,
        reason: `Plugin "${pluginName}" is inactive (uninstalled)`,
      }
    }

    const manifest: PluginManifest = plugin.manifest
    const riskLevel = manifest.riskLevel

    // 2. Permission check — map tool name to required permission
    const requiredPerm = this.mapToolToPermission(toolName)
    if (requiredPerm && !manifest.permissions.includes(requiredPerm)) {
      const event: AuditEvent = {
        timestamp: new Date().toISOString(),
        pluginName,
        toolName,
        action: 'reject',
        reason: `Missing permission "${requiredPerm}"`,
        riskLevel,
      }
      this.auditLog.push(event)
      return {
        success: false,
        reason: `Plugin "${pluginName}" is not allowed to use tool "${toolName}" (requires permission "${requiredPerm}")`,
      }
    }

    // 3. High-risk / critical operations need approval
    if (
      (riskLevel === RiskLevel.High || riskLevel === RiskLevel.Critical) &&
      this.approvalCallback
    ) {
      const pendingEvent: AuditEvent = {
        timestamp: new Date().toISOString(),
        pluginName,
        toolName,
        action: 'pending_approval',
        reason: `Risk level "${riskLevel}" requires approval`,
        riskLevel,
      }
      this.auditLog.push(pendingEvent)

      const decision = await this.approvalCallback(pendingEvent)

      if (decision === 'denied') {
        const deniedEvent: AuditEvent = {
          timestamp: new Date().toISOString(),
          pluginName,
          toolName,
          action: 'denied',
          reason: 'Approval denied',
          riskLevel,
        }
        this.auditLog.push(deniedEvent)
        return {
          success: false,
          reason: `Operation "${toolName}" by plugin "${pluginName}" was denied`,
        }
      }

      // Approval granted
      this.auditLog.push({
        timestamp: new Date().toISOString(),
        pluginName,
        toolName,
        action: 'approved',
        riskLevel,
      })
    }

    if (
      (riskLevel === RiskLevel.High || riskLevel === RiskLevel.Critical) &&
      !this.approvalCallback
    ) {
      return {
        success: false,
        reason: `Operation "${toolName}" by plugin "${pluginName}" requires an approval callback for risk level "${riskLevel}"`,
      }
    }

    const tool = toolRegistry.get(toolName)
    if (!tool) {
      const event: AuditEvent = {
        timestamp: new Date().toISOString(),
        pluginName,
        toolName,
        action: 'reject',
        reason: `Tool "${toolName}" not found`,
        riskLevel,
      }
      this.auditLog.push(event)
      return {
        success: false,
        reason: `Tool "${toolName}" is not registered`,
      }
    }

    const executionContext: ToolContext = {
      conversationId: context?.conversationId ?? `plugin-${pluginName}`,
      workspacePath: context?.workspacePath ?? process.cwd(),
      agentId: context?.agentId ?? pluginName,
      runId: context?.runId ?? `plugin-tool-${Date.now()}`,
      abortSignal: context?.abortSignal ?? new AbortController().signal,
    }

    // 4. Execute the resolved tool handler.
    const executeEvent: AuditEvent = {
      timestamp: new Date().toISOString(),
      pluginName,
      toolName,
      action: 'execute',
      riskLevel,
    }
    this.auditLog.push(executeEvent)

    const result = await tool.handler(args, executionContext)
    if (!result.ok) {
      return {
        success: false,
        reason: result.error,
      }
    }

    return {
      success: true,
      data: result.value,
    }
  }

  // ── Audit log ────────────────────────────────────────────────────────────

  /** Return a copy of the audit log. */
  getAuditLog(): AuditEvent[] {
    return [...this.auditLog]
  }

  /** Clear the audit log. */
  clearAuditLog(): void {
    this.auditLog = []
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  /**
   * Map a tool name to the permission it requires.
   * Extensible — in production this could come from a registry of tool definitions.
   */
  private mapToolToPermission(toolName: string): Permission | null {
    const toolPermissionMap: Record<string, Permission> = {
      read_file: 'fs_read',
      write_file: 'fs_write',
      edit_file: 'fs_write',
      bash: 'bash',
      terminal: 'bash',
      fetch: 'network',
      web_search: 'network',
      mcp_call: 'mcp',
      env_get: 'env_read',
    }
    return toolPermissionMap[toolName] ?? null
  }
}

// ── Singleton export ──────────────────────────────────────────────────────────

/** Convenience singleton for app-wide use. */
export const defaultSandbox = new PluginSandbox()

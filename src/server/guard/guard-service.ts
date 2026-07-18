// ─── V10 WP5 — Governance: GuardService ───
// Manages InjectionGuard lifecycle, exposes scanAndDecide + stats.

import { InjectionGuard } from './injection-guard'
import type { GuardMode, GuardConfig, GuardDecision, ScanResult } from './injection-guard'
import { ALL_INJECTION_RULES } from './injection-rules'

// ─── Types ───

export type GuardStatsEntry = {
  mode: GuardMode
  totalScans: number
  blocked: number
  audited: number
  allowed: number
}

export interface GuardServiceOptions {
  mode?: GuardMode
  maxInputLength?: number
  blockThreshold?: number
  warnThreshold?: number
}

// ─── Stats tracker ───

interface StatsBucket {
  totalScans: number
  blocked: number
  audited: number
  allowed: number
}

// ─── GuardService ───

export class GuardService {
  private guard: InjectionGuard
  private initialized = false
  private stats: Record<GuardMode, StatsBucket> = {
    off: { totalScans: 0, blocked: 0, audited: 0, allowed: 0 },
    audit: { totalScans: 0, blocked: 0, audited: 0, allowed: 0 },
    block: { totalScans: 0, blocked: 0, audited: 0, allowed: 0 },
  }

  constructor(options?: GuardServiceOptions) {
    this.guard = new InjectionGuard(options as GuardConfig)
  }

  /** Load rules and start the guard. */
  init(): void {
    if (this.initialized) return
    this.guard.setRules(ALL_INJECTION_RULES)
    this.guard.reconfigure({ mode: this.resolveMode() })
    this.initialized = true
  }

  /** Scan input and decide based on the current guard mode. */
  scanAndDecide(input: string, mode?: GuardMode): { scanResult: ScanResult; decision: GuardDecision } {
    this.ensureInitialized()

    const effectiveMode = mode ?? this.resolveMode()

    if (effectiveMode === 'off') {
      this.recordStats('off', 'allow')
      return {
        scanResult: {
          detected: false,
          riskScore: 0,
          severity: 'low',
          matchedRules: [],
          action: 'allow',
          inputHash: '',
          inputLength: input.length,
          inputTruncated: false,
        },
        decision: { action: 'allow', reason: 'Guard is disabled (mode=off)' },
      }
    }

    // Temporarily switch mode for this scan
    const originalConfig = this.guard.getConfig()
    this.guard.reconfigure({ mode: effectiveMode })

    const { scanResult, decision } = this.guard.guard(input)

    // Restore original config
    this.guard.reconfigure(originalConfig)

    this.recordStats(effectiveMode, decision.action)

    return { scanResult, decision }
  }

  /** Reset all stats counters. */
  resetStats(): void {
    for (const key of Object.keys(this.stats) as GuardMode[]) {
      this.stats[key] = { totalScans: 0, blocked: 0, audited: 0, allowed: 0 }
    }
  }

  /** Get aggregated stats across all modes. */
  getStats(): { totalScans: number; blocked: number; audited: number; allowed: number; byMode: GuardStatsEntry[] } {
    const byMode: GuardStatsEntry[] = (['off', 'audit', 'block'] as GuardMode[]).map((mode) => ({
      mode,
      ...this.stats[mode],
    }))

    const totalScans = byMode.reduce((s, e) => s + e.totalScans, 0)
    const blocked = byMode.reduce((s, e) => s + e.blocked, 0)
    const audited = byMode.reduce((s, e) => s + e.audited, 0)
    const allowed = byMode.reduce((s, e) => s + e.allowed, 0)

    return { totalScans, blocked, audited, allowed, byMode }
  }

  /** Whether guard is currently in blocking mode for an agent run. */
  isBlocking(): boolean {
    return this.resolveMode() === 'block'
  }

  /** Whether guard is in audit mode for an agent run. */
  isAuditing(): boolean {
    return this.resolveMode() === 'audit'
  }

  // ─── Private ───

  private ensureInitialized(): void {
    if (!this.initialized) {
      this.init()
    }
  }

  private resolveMode(): GuardMode {
    const env = (typeof process !== 'undefined' ? process.env : {}) as Record<string, string | undefined>
    const mode = (env['GUARD_MODE'] ?? '').toLowerCase()
    if (mode === 'off' || mode === 'audit' || mode === 'block') return mode
    return 'audit'
  }

  private recordStats(mode: GuardMode, action: 'allow' | 'block' | 'audit'): void {
    this.stats[mode].totalScans++
    if (action === 'block') this.stats[mode].blocked++
    if (action === 'audit') this.stats[mode].audited++
    if (action === 'allow') this.stats[mode].allowed++
  }
}

// ─── Singleton ───

let globalGuardService: GuardService | null = null

export function getGuardService(): GuardService {
  if (!globalGuardService) {
    globalGuardService = new GuardService()
    globalGuardService.init()
  }
  return globalGuardService
}

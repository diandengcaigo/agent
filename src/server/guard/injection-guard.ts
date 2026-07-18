// ─── POC-5 AI Governance: InjectionGuard ───
// Scans input against injection rules and makes allow/block/audit decisions.

import {
  type InjectionRule,
  type RuleSeverity,
  type RuleAction,
  ALL_INJECTION_RULES,
  SEVERITY_WEIGHTS,
  DEFAULT_MAX_INPUT_LENGTH,
} from './injection-rules'

// ─── Types ───

export type GuardMode = 'off' | 'audit' | 'block'

export interface MatchedRule {
  ruleId: string
  ruleName: string
  severity: RuleSeverity
  category: string
  description: string
  action: RuleAction
  matchCount: number
  matchSnippet: string
}

export interface ScanResult {
  detected: boolean
  riskScore: number
  severity: RuleSeverity
  matchedRules: MatchedRule[]
  action: RuleAction
  inputHash: string
  inputLength: number
  inputTruncated: boolean
}

export interface GuardDecision {
  action: 'allow' | 'block' | 'audit'
  reason: string
}

export interface GuardConfig {
  mode: GuardMode
  maxInputLength?: number
  blockThreshold?: number
  warnThreshold?: number
}

// ─── Default configuration ───

const DEFAULT_CONFIG: Required<GuardConfig> = {
  mode: 'audit',
  maxInputLength: DEFAULT_MAX_INPUT_LENGTH,
  blockThreshold: 60,
  warnThreshold: 30,
}

function getEnvConfig(): Partial<GuardConfig> {
  const env = (typeof process !== 'undefined' ? process.env : {}) as Record<string, string | undefined>
  const config: Partial<GuardConfig> = {}

  const mode = (env['GUARD_MODE'] ?? '').toLowerCase()
  if (mode === 'off' || mode === 'audit' || mode === 'block') {
    config.mode = mode
  }

  if (env['GUARD_MAX_INPUT_LENGTH']) {
    const n = parseInt(env['GUARD_MAX_INPUT_LENGTH'], 10)
    if (n > 0) config.maxInputLength = n
  }

  if (env['GUARD_BLOCK_THRESHOLD']) {
    const n = parseInt(env['GUARD_BLOCK_THRESHOLD'], 10)
    if (n >= 0 && n <= 100) config.blockThreshold = n
  }

  if (env['GUARD_WARN_THRESHOLD']) {
    const n = parseInt(env['GUARD_WARN_THRESHOLD'], 10)
    if (n >= 0 && n <= 100) config.warnThreshold = n
  }

  return config
}

// ─── SHA-256 hash helper (pure JS, crypto built-in) ───

function sha256(input: string): string {
  // Prefer Node.js crypto module (available in Node.js/Next.js server-side).
  const hasNodeCrypto = typeof process !== 'undefined' &&
    process.versions?.node &&
    typeof require === 'function'
  if (hasNodeCrypto) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const nodeCrypto = require('crypto') as { createHash: (algo: string) => { update: (d: string) => { digest: (enc: string) => string } } }
      return nodeCrypto.createHash('sha256').update(input).digest('hex')
    } catch {
      return simpleHash(input)
    }
  }
  // Browser fallback (Web Crypto API) — not commonly used but kept for completeness.
  // Unlike Node.js, this runs async, so we call simpleHash for sync consistency.
  return simpleHash(input)
}

function simpleHash(input: string): string {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i)
    hash = ((hash << 5) - hash + char) | 0
  }
  // Convert to hex-like string
  return Math.abs(hash).toString(16).padStart(8, '0') + '_' + input.length.toString(16)
}

// ─── InjectionGuard ───

export class InjectionGuard {
  private rules: InjectionRule[]
  private config: Required<GuardConfig>
  private readonly envLoaded: boolean

  constructor(config?: GuardConfig) {
    this.rules = ALL_INJECTION_RULES
    const envCfg = getEnvConfig()
    this.envLoaded = Object.keys(envCfg).length > 0
    this.config = { ...DEFAULT_CONFIG, ...envCfg, ...config }
  }

  /** Reload configuration from env vars / new config object. */
  reconfigure(config?: Partial<GuardConfig>): void {
    const envCfg = getEnvConfig()
    this.config = { ...DEFAULT_CONFIG, ...envCfg, ...config }
  }

  /** Returns current effective configuration. */
  getConfig(): Required<GuardConfig> {
    return { ...this.config }
  }

  /** Returns whether any env-based config was loaded. */
  hasEnvConfig(): boolean {
    return this.envLoaded
  }

  /**
   * Scan `input` against all active rules.
   * Returns scan results without making a decision.
   */
  scan(input: string): ScanResult {
    if (!input || typeof input !== 'string') {
      return {
        detected: false,
        riskScore: 0,
        severity: 'low',
        matchedRules: [],
        action: 'allow',
        inputHash: '',
        inputLength: 0,
        inputTruncated: false,
      }
    }

    const inputLength = input.length
    const inputTruncated = inputLength > this.config.maxInputLength
    const inputHash = sha256(input)
    const matchedRules: MatchedRule[] = []
    let effectiveAction: RuleAction = 'allow'

    // Apply each rule's patterns
    for (const rule of this.rules) {
      if (rule.patterns.length === 0) {
        // Rules with no patterns are checked programmatically
        // e.g. co_excessive_length is handled via length check
        if (rule.id === 'co_excessive_length' && inputTruncated) {
          const snippet = input.substring(0, 80) + '...'
          matchedRules.push({
            ruleId: rule.id,
            ruleName: rule.name,
            severity: rule.severity,
            category: rule.category,
            description: rule.description,
            action: rule.action,
            matchCount: 1,
            matchSnippet: snippet,
          })
          if (rule.action === 'block') effectiveAction = 'block'
          if (effectiveAction !== 'block' && rule.action === 'audit') effectiveAction = 'audit'
        }
        continue
      }

      let matchCount = 0
      let lastMatchIndex = -1

      for (const pattern of rule.patterns) {
        // Reset lastIndex for global regexes
        pattern.lastIndex = 0
        let match = pattern.exec(input)
        if (match) {
          matchCount++
          if (match.index > lastMatchIndex) {
            lastMatchIndex = match.index
          }
          // Continue scanning for more matches in the same input
          let next: RegExpExecArray | null
          while ((next = pattern.exec(input)) !== null) {
            matchCount++
            if (next.index > lastMatchIndex) {
              lastMatchIndex = next.index
            }
          }
        }
      }

      if (matchCount > 0) {
        const snippetStart = Math.max(0, lastMatchIndex - 20)
        const snippet = input.substring(snippetStart, snippetStart + 60)
        matchedRules.push({
          ruleId: rule.id,
          ruleName: rule.name,
          severity: rule.severity,
          category: rule.category,
          description: rule.description,
          action: rule.action,
          matchCount,
          matchSnippet: snippet,
        })
        if (rule.action === 'block') effectiveAction = 'block'
        if (effectiveAction !== 'block' && rule.action === 'audit') effectiveAction = 'audit'
      }
    }

    // Compute risk score
    const riskScore = this.computeRiskScore(matchedRules)
    const severity = this.classifySeverity(riskScore)

    return {
      detected: matchedRules.length > 0,
      riskScore,
      severity,
      matchedRules,
      action: effectiveAction,
      inputHash,
      inputLength,
      inputTruncated,
    }
  }

  /**
   * Decide what to do based on scan results and current guard mode.
   */
  decide(scanResult: ScanResult): GuardDecision {
    // Guard is off: always allow
    if (this.config.mode === 'off') {
      return { action: 'allow', reason: 'Guard is disabled' }
    }

    // Nothing detected: always allow
    if (!scanResult.detected) {
      return { action: 'allow', reason: 'No injection pattern detected' }
    }

    const { riskScore, severity, action: ruleAction } = scanResult

    // Block mode: block if score >= threshold, otherwise audit
    if (this.config.mode === 'block') {
      if (riskScore >= this.config.blockThreshold) {
        return {
          action: 'block',
          reason: `Input blocked: detected injection pattern(s) — riskScore=${riskScore}, severity=${severity}`,
        }
      }
      return {
        action: 'audit',
        reason: `Input flagged: riskScore=${riskScore} below block threshold ${this.config.blockThreshold}, severity=${severity}`,
      }
    }

    // Audit mode: always audit (never block)
    return {
      action: 'audit',
      reason: `Input suspicious: riskScore=${riskScore}, severity=${severity} (audit-only mode)`,
    }
  }

  /**
   * Convenience: scan + decide in one call.
   */
  guard(input: string): { scanResult: ScanResult; decision: GuardDecision } {
    const scanResult = this.scan(input)
    const decision = this.decide(scanResult)
    return { scanResult, decision }
  }

  /** Update the rule set at runtime. */
  setRules(rules: InjectionRule[]): void {
    this.rules = rules
  }

  /** Get the current rule count. */
  getRuleCount(): number {
    return this.rules.length
  }

  // ─── Private helpers ───

  private computeRiskScore(matchedRules: MatchedRule[]): number {
    if (matchedRules.length === 0) return 0
    let total = 0
    for (const r of matchedRules) {
      total += SEVERITY_WEIGHTS[r.severity] ?? 10
    }
    return Math.min(100, total)
  }

  private classifySeverity(score: number): RuleSeverity {
    if (score >= 80) return 'critical'
    if (score >= 50) return 'high'
    if (score >= 20) return 'medium'
    return 'low'
  }
}

/**
 * V4 POC-4 Enterprise Policy Engine
 *
 * A simple if-then rule engine for evaluating tool/action
 * requests against configurable policies with built-in
 * rules for high-risk tools and after-hours approval.
 */

export type PolicyAction = 'allow' | 'deny' | 'approval'

export interface PolicyContext {
  userId: string
  role: string
  /** ISO 8601 timestamp of the request */
  timestamp: string
  /** Additional contextual attributes */
  [key: string]: unknown
}

export interface RuleCondition {
  /** JSON path–style field in action or context. Simple dot notation. */
  field: string
  operator: 'eq' | 'neq' | 'in' | 'nin' | 'gt' | 'lt' | 'regex'
  value: unknown
}

export interface RuleAction {
  effect: PolicyAction
  reason: string
}

export interface Rule {
  id: string
  name: string
  conditions: RuleCondition[]
  action: RuleAction
  priority: number
  enabled: boolean
}

export interface EvaluationResult {
  action: PolicyAction
  matchedRuleId: string | null
  matchedRuleName: string | null
  explanation: string
}

export class PolicyEngine {
  private rules: Map<string, Rule> = new Map()

  constructor() {
    // Register preset rules on construction
    this.registerPresetRules()
  }

  // ---------------------------------------------------------------------------
  // Preset rules
  // ---------------------------------------------------------------------------

  private registerPresetRules(): void {
    // Rule 1: High-risk tools require explicit approval (deny without approval)
    this.addRule({
      id: 'high-risk-tool-require-approval',
      name: 'High-risk tools require approval',
      conditions: [
        { field: 'action.riskLevel', operator: 'eq', value: 'high' },
      ],
      action: {
        effect: 'approval',
        reason: 'High-risk tools require explicit human approval before execution',
      },
      priority: 100,
      enabled: true,
    })

    // Rule 2: After-hours (outside 09:00–18:00) requires approval for medium risk
    this.addRule({
      id: 'after-hours-approval',
      name: 'After-hours approval required for medium+ risk',
      conditions: [
        { field: 'action.riskLevel', operator: 'in', value: ['medium', 'high'] },
        { field: 'context.timestamp', operator: 'regex', value: 'T(0[0-9]|1[0-9]|2[0-3]):' },
      ],
      action: {
        effect: 'approval',
        reason: 'Action requested outside standard business hours (09:00–18:00) requires approval',
      },
      priority: 50,
      enabled: true,
    })

    // Rule 3: Read-only tools are always allowed
    this.addRule({
      id: 'read-only-allow',
      name: 'Read-only tools always allowed',
      conditions: [
        { field: 'action.sideEffectClass', operator: 'eq', value: 'read' },
      ],
      action: {
        effect: 'allow',
        reason: 'Read-only tools pose no risk to workspace or system state',
      },
      priority: 200,
      enabled: true,
    })

    // Rule 4: Shell / deploy from guest role denied
    this.addRule({
      id: 'guest-no-shell',
      name: 'Guest role denied shell and deploy',
      conditions: [
        { field: 'context.role', operator: 'eq', value: 'guest' },
        { field: 'action.sideEffectClass', operator: 'in', value: ['shell', 'deploy'] },
      ],
      action: {
        effect: 'deny',
        reason: 'Guest users are not permitted to execute shell or deploy actions',
      },
      priority: 150,
      enabled: true,
    })
  }

  // ---------------------------------------------------------------------------
  // Rule management
  // ---------------------------------------------------------------------------

  /**
   * Add a new rule. If a rule with the same id already exists, it is overwritten.
   */
  addRule(rule: Rule): void {
    this.rules.set(rule.id, { ...rule })
  }

  /**
   * Remove a rule by id.
   */
  removeRule(ruleId: string): boolean {
    return this.rules.delete(ruleId)
  }

  /**
   * Enable or disable a rule.
   */
  setRuleEnabled(ruleId: string, enabled: boolean): boolean {
    const rule = this.rules.get(ruleId)
    if (!rule) return false
    rule.enabled = enabled
    return true
  }

  /**
   * Get all rules.
   */
  getRules(): Rule[] {
    return Array.from(this.rules.values())
  }

  // ---------------------------------------------------------------------------
  // Evaluation
  // ---------------------------------------------------------------------------

  /**
   * Evaluate an action against the policy engine.
   *
   * @param action - The action being requested (e.g. { toolName, riskLevel, sideEffectClass })
   * @param context - The context of the request (user, role, timestamp, etc.)
   * @returns An EvaluationResult with the effective policy action and explanation.
   */
  evaluate(
    action: Record<string, unknown>,
    context: PolicyContext,
  ): EvaluationResult {
    const sortedRules = this.getSortedEnabledRules()

    for (const rule of sortedRules) {
      if (this.matchesAllConditions(rule.conditions, action, context)) {
        return {
          action: rule.action.effect,
          matchedRuleId: rule.id,
          matchedRuleName: rule.name,
          explanation: rule.action.reason,
        }
      }
    }

    // Default: deny if no rule matched (fail closed)
    return {
      action: 'deny',
      matchedRuleId: null,
      matchedRuleName: null,
      explanation: 'No matching policy rule — access denied by default (fail-closed)',
    }
  }

  /**
   * Get a human-readable explanation for why a particular rule was matched.
   */
  getExplaination(ruleId: string): string | null {
    const rule = this.rules.get(ruleId)
    if (!rule) return null

    const conditionsStr = rule.conditions
      .map((c) => `${c.field} ${c.operator} ${JSON.stringify(c.value)}`)
      .join(' AND ')

    return `Rule "${rule.name}" (${rule.id}):\n  Conditions: ${conditionsStr}\n  Effect: ${rule.action.effect}\n  Reason: ${rule.action.reason}`
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private getSortedEnabledRules(): Rule[] {
    return Array.from(this.rules.values())
      .filter((r) => r.enabled)
      .sort((a, b) => b.priority - a.priority) // higher priority first
  }

  private matchesAllConditions(
    conditions: RuleCondition[],
    action: Record<string, unknown>,
    context: PolicyContext,
  ): boolean {
    return conditions.every((cond) => {
      const resolvedValue = this.resolveField(cond.field, action, context)
      return this.evaluateCondition(cond.operator, resolvedValue, cond.value)
    })
  }

  /**
   * Resolve a dot-notation field path against action and context objects.
   * Fields prefixed with "action." or "context." are resolved accordingly.
   */
  private resolveField(
    field: string,
    action: Record<string, unknown>,
    context: PolicyContext,
  ): unknown {
    if (field.startsWith('action.')) {
      const key = field.slice(7)
      return action[key]
    }
    if (field.startsWith('context.')) {
      const key = field.slice(8)
      return (context as Record<string, unknown>)[key]
    }
    // Fallback: try action then context
    if (field in action) return action[field]
    if (field in context) return (context as Record<string, unknown>)[field]
    return undefined
  }

  private evaluateCondition(
    operator: RuleCondition['operator'],
    actual: unknown,
    expected: unknown,
  ): boolean {
    switch (operator) {
      case 'eq':
        return actual === expected
      case 'neq':
        return actual !== expected
      case 'in':
        return Array.isArray(expected) && expected.includes(actual)
      case 'nin':
        return !Array.isArray(expected) || !expected.includes(actual)
      case 'gt':
        return typeof actual === 'number' && typeof expected === 'number' && actual > expected
      case 'lt':
        return typeof actual === 'number' && typeof expected === 'number' && actual < expected
      case 'regex':
        return typeof actual === 'string' && typeof expected === 'string'
          ? new RegExp(expected).test(actual)
          : false
      default:
        return false
    }
  }
}

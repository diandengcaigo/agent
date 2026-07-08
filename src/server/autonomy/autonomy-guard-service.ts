/**
 * AutonomyGuardService - Risk assessment & approval for autonomous agent actions.
 *
 * V6 POC Sprint 1: Autonomy Guard.
 * Scores actions by risk, enforces approval gates, and provides escalation paths.
 */

// Ô Ô Ô Ô Ô Types Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical'

export interface Action {
  type: string
  resource: string
  agentId: string
  orgId: string
  input: Record<string, unknown>
}

export interface ActionAssessment {
  action: Action
  riskLevel: RiskLevel
  riskScore: number
  reasons: string[]
  requiresApproval: boolean
  approved: boolean | null
  approver?: string
  denialReason?: string
  escalated: boolean
  assessedAt: string
}

// Ô Ô Ô Ô Ô Service Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô Ô �
export class AutonomyGuardService {
  private readonly assessments = new Map<string, ActionAssessment>()

  /**
   * Assess an action — compute its risk level and determine
   * whether it requires human approval before execution.
   */
  async assessAction(action: Action): Promise<ActionAssessment> {
    const score = this.riskScore(action)
    const reasons: string[] = []
    let riskLevel: RiskLevel

    if (score >= 80) {
      riskLevel = 'critical'
      reasons.push('Critical risk – immediate human escalation required')
    } else if (score >= 50) {
      riskLevel = 'high'
      reasons.push('High risk – requires explicit human approval')
    } else if (score >= 20) {
      riskLevel = 'medium'
      reasons.push('Medium risk – review recommended')
    } else {
      riskLevel = 'low'
    }

    const requiresApproval = riskLevel === 'critical' || riskLevel === 'high'

    const assessment: ActionAssessment = {
      action,
      riskLevel,
      riskScore: score,
      reasons,
      requiresApproval,
      approved: requiresApproval ? null : true,
      escalated: false,
      assessedAt: new Date().toISOString(),
    }

    const key = this.assessmentKey(action)
    this.assessments.set(key, assessment)
    return assessment
  }

  /**
   * Compute a risk score (0-100) for the given action.
   *
   * Heuristics evaluated:
   *  - Destructive resource types (delete, drop, destroy, remove)
   *  - File-system mutations outside temp/workspace directories
   *  - External network mutations (POST/PUT/DELETE to prod URLs)
   *  - Agent self-modification attempts
   *  - High-sensitivity resource patterns (secrets, credentials, billing)
   */
  riskScore(action: Action): number {
    let score = 0
    const type = action.type.toLowerCase()
    const resource = action.resource.toLowerCase()

    // Action type penalties
    if (/delete|drop|destroy|remove/i.test(type)) {
      score += 35
    }
    if (/write|create|update|patch|put|post/i.test(type)) {
      score += 15
    }
    if (/execute|run|bash|shell|exec/i.test(type)) {
      score += 25
    }

    // Resource sensitivity
    if (/secret|credential|password|token|key|billing|payment/i.test(resource)) {
      score += 30
    }
    if (/agent|self|profile|config/i.test(resource) && /update|modify|delete|write/i.test(type)) {
      score += 40
    }
    if (/prod|production|live/i.test(resource)) {
      score += 20
    }
    if (/deploy|release|publish/i.test(type)) {
      score += 30
    }
    if (/workspace|temp/i.test(resource)) {
      score = Math.max(0, score - 15)
    }

    // Input content heuristics
    const input = action.input ?? {}
    const inputStr = JSON.stringify(input).toLowerCase()
    if (/rm\s+-rf|format|wipe|truncate/i.test(inputStr)) {
      score += 40
    }
    if (/sudo|admin|root|chmid+777/i.test(inputStr)) {
      score += 20
    }

    return Math.min(100, Math.max(0, score))
  }

  /**
   * Approve a previously assessed action.
   * Returns the updated assessment or throws if the action was not assessed.
   */
  async approve(action: Action, approver: string): Promise<ActionAssessment> {
    const key = this.assessmentKey(action)
    const assessment = this.assessments.get(key)
    if (!assessment) {
      throw new Error(`Action not assessed: ${JSON.stringify(action)}`)
    }
    assessment.approved = true
    assessment.approver = approver
    return assessment
  }

  /**
   * Deny a previously assessed action with a reason.
   */
  async deny(action: Action, reason: string): Promise<ActionAssessment> {
    const key = this.assessmentKey(action)
    const assessment = this.assessments.get(key)
    if (!assessment) {
      throw new Error(`Action not assessed: ${JSON.stringify(action)}`)
    }
    assessment.approved = false
    assessment.denialReason = reason
    return assessment
  }

  /**
   * Escalate an action to human oversight (for critical-risk events).
   */
  async escalate(action: Action): Promise<ActionAssessment> {
    const key = this.assessmentKey(action)
    const assessment = this.assessments.get(key)
    if (!assessment) {
      throw new Error(`Action not assessed: ${JSON.stringify(action)}`)
    }
    assessment.escalated = true
    assessment.riskLevel = 'critical'
    return assessment
  }

  // Ô Ô Internal helpers Ô Ô

  private assessmentKey(action: Action): string {
    return `${action.agentId}::${action.orgId}::${action.type}::${action.resource}`
  }
}

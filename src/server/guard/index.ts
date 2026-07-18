// ─── POC-5 AI Governance: Guard Module Index ───
// Unified exports for the injection guard system.

export { InjectionGuard } from './injection-guard'
export type { GuardMode, GuardConfig, GuardDecision, MatchedRule, ScanResult } from './injection-guard'

export {
  ALL_INJECTION_RULES,
  CATEGORY_LABELS,
  SEVERITY_WEIGHTS,
  DEFAULT_MAX_INPUT_LENGTH,
  getRuleCounts,
} from './injection-rules'
export type {
  InjectionRule,
  RuleSeverity,
  RuleCategory,
  RuleAction,
} from './injection-rules'

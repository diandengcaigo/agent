/**
 * Requirement Gap Service
 *
 * Detects incomplete or ambiguous requirements before development starts.
 * Uses simple heuristics / regex to surface gaps that need human attention.
 *
 * P0 — enforced by QualityGate before task creation.
 */

// ─── Gap Types ───────────────────────────────────────────

export const GAP_TYPES = [
  'UNSPECIFIED_ACCEPTANCE_CRITERIA',
  'MISSING_ERROR_HANDLING',
  'AMBIGUOUS_SCOPE',
  'UNKNOWN_TECH_STACK',
  'NO_TEST_PLAN',
  'NO_SECURITY_REQUIREMENT',
] as const

export type GapType = (typeof GAP_TYPES)[number]

// ─── Data structures ─────────────────────────────────────

export interface RequirementGap {
  type: GapType
  description: string
  severity: 'blocking' | 'warning'
  suggestedAction: string
}

// ─── Heuristic checks ───────────────────────────────────

/** Common indicators of ambiguous / unfinished scope language. */
const VAGUE_PATTERNS = /\b(etc|and\s+so\s+on|and\s+more|similar\s+items?|as\s+needed|as\s+appropriate)\b/i

/** Patterns that suggest acceptance criteria are present. */
const ACCEPTANCE_PATTERNS = /\b(acceptance\s+criteria|given\s+|when\s+|then\s+|should\s+|must\s+|expected\s+result|verify|validation)\b/i

/** Patterns that suggest error handling has been considered. */
const ERROR_PATTERNS = /\b(error|edge\s+case|exception|fallback|timeout|retry|fail(\s*over)?|invalid|empty\s+state|loading\s+state)\b/i

/** Patterns that suggest a tech stack has been named. */
const TECH_PATTERNS = /\b(React?|Vue|Angular|Node|Python|Go|Rust|PostgreSQL|SQLite|Redis|Docker|AWS|GCP|Azure|TypeScript|Next\s*\.?\s*js|Express|Fastify|Django|Flask|Spring|Laravel|Rails)\b/i

/** Patterns that suggest testing has been mentioned. */
const TEST_PATTERNS = /\b(test|spec|unit\s*test|integration\s*test|e2e|end[-\s]to[-\s]end|coverage|jest|vitest|pytest|playwright|cypress)\b/i

/** Patterns that suggest security has been considered. */
const SECURITY_PATTERNS = /\b(security|auth|authentication|authorization|RBAC|OWASP|XSS|CSRF|SQL\s*injection|HTTPS|CORS|encrypt|sanitize|permission|role)\b/i

// ─── Public API ──────────────────────────────────────────

/**
 * Analyse a requirement text and return all detected gaps.
 * Each gap is either a `blocking` issue (development should not start)
 * or a `warning` (should be reviewed before proceeding).
 */
export function detectRequirementGaps(requirementText: string): RequirementGap[] {
  const gaps: RequirementGap[] = []

  // 1. Acceptance criteria
  if (!ACCEPTANCE_PATTERNS.test(requirementText)) {
    gaps.push({
      type: 'UNSPECIFIED_ACCEPTANCE_CRITERIA',
      description: 'No acceptance criteria found in the requirement. Consider adding Given/When/Then or verification steps.',
      severity: 'blocking',
      suggestedAction: 'Add explicit acceptance criteria using a structured format (e.g. Given-When-Then) or a validation checklist.',
    })
  }

  // 2. Error handling
  if (!ERROR_PATTERNS.test(requirementText)) {
    gaps.push({
      type: 'MISSING_ERROR_HANDLING',
      description: 'No error handling or edge case discussion found. Requirements should specify behaviour for failures, empty states, timeouts, and invalid inputs.',
      severity: 'warning',
      suggestedAction: 'Document expected behaviour for errors, empty states, loading states, and invalid user input.',
    })
  }

  // 3. Ambiguous scope
  if (VAGUE_PATTERNS.test(requirementText)) {
    gaps.push({
      type: 'AMBIGUOUS_SCOPE',
      description: 'Requirement contains vague language (e.g. "etc", "and so on") suggesting the scope is not fully defined.',
      severity: 'blocking',
      suggestedAction: 'Replace vague terms with an explicit, exhaustive list of items or capabilities.',
    })
  }

  // 4. Tech stack
  if (!TECH_PATTERNS.test(requirementText)) {
    gaps.push({
      type: 'UNKNOWN_TECH_STACK',
      description: 'No technology stack is mentioned or implied.',
      severity: 'blocking',
      suggestedAction: 'Specify the technology stack (language, framework, database, infrastructure) this requirement targets.',
    })
  }

  // 5. Test plan
  if (!TEST_PATTERNS.test(requirementText)) {
    gaps.push({
      type: 'NO_TEST_PLAN',
      description: 'No testing approach or framework is mentioned.',
      severity: 'warning',
      suggestedAction: 'Define the testing strategy: what framework, what level of coverage, and key test scenarios.',
    })
  }

  // 6. Security requirement
  if (!SECURITY_PATTERNS.test(requirementText)) {
    gaps.push({
      type: 'NO_SECURITY_REQUIREMENT',
      description: 'No security requirements or concerns mentioned.',
      severity: 'warning',
      suggestedAction: 'Review for any security implications (auth, data sensitivity, permissions, input validation) and document them.',
    })
  }

  return gaps
}

/**
 * Returns `true` if any of the gaps are blocking (severity === 'blocking').
 */
export function hasBlockingGaps(gaps: RequirementGap[]): boolean {
  return gaps.some((g) => g.severity === 'blocking')
}

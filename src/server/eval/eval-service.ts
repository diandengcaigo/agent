/**
 * EvalService — Evaluation Suite Runner
 *
 * POC-2 EvalOps Quality Gate integration.
 * Runs evaluation suites against agent outputs and produces
 * promptfoo-compatible JSONL results.
 *
 * Each suite consists of a named collection of test cases.  The service
 * compares actual outputs against expected outputs and reports pass/fail
 * per case along with aggregate suite-level metrics.
 */

// ─── Types ───────────────────────────────────────────────

export interface EvalCase {
  /** Unique case identifier (e.g. the test name or prompt) */
  input: string
  /** The ground-truth / expected answer */
  expectedOutput: string
  /** What the agent actually produced */
  actualOutput: string
  /** Whether the actual output matches the expected output */
  passed: boolean
  /** Optional free-form metadata (provider, model, latency, …) */
  metadata?: Record<string, unknown>
}

export interface EvalResult {
  /** Name of the evaluation suite */
  suiteName: string
  /** Fraction of cases that passed (0.0 – 1.0) */
  passRate: number
  totalCases: number
  passedCases: number
  failedCases: number
  /** Individual case results (useful for debugging) */
  cases: EvalCase[]
  /** ISO-8601 timestamp of when the suite was run */
  timestamp: string
}

export interface EvalSuiteOptions {
  /** Comparison function; defaults to exact string equality */
  comparator?: (actual: string, expected: string) => boolean
  /** Optional metadata to attach to every case in the suite */
  metadata?: Record<string, unknown>
}

export type JsonlRow = {
  prompt: string
  ideal: string
  output: string
  passed: boolean
  [key: string]: unknown
}

// ─── Default comparator ──────────────────────────────────

function defaultComparator(actual: string, expected: string): boolean {
  return actual.trim().toLowerCase() === expected.trim().toLowerCase()
}

// ─── EvalService ─────────────────────────────────────────

export class EvalService {
  private readonly defaultOptions: EvalSuiteOptions

  constructor(options?: EvalSuiteOptions) {
    this.defaultOptions = {
      comparator: defaultComparator,
      ...options,
    }
  }

  /**
   * Run a complete evaluation suite.
   *
   * @param suiteName - Logical name for this suite (e.g. "code-gen-v1")
   * @param cases     - Array of test cases to evaluate
   * @param options   - Per-run overrides (comparator, metadata)
   */
  runSuite(
    suiteName: string,
    cases: Omit<EvalCase, 'passed'>[],
    options?: EvalSuiteOptions,
  ): EvalResult {
    const merged: EvalSuiteOptions = { ...this.defaultOptions, ...options }
    const comparator = merged.comparator ?? defaultComparator

    const evaluated: EvalCase[] = cases.map((c) => ({
      ...c,
      passed: comparator(c.actualOutput, c.expectedOutput),
      metadata: { ...merged.metadata, ...c.metadata },
    }))

    const totalCases = evaluated.length
    const passedCases = evaluated.filter((c) => c.passed).length
    const failedCases = totalCases - passedCases
    const passRate = totalCases > 0 ? passedCases / totalCases : 0

    return {
      suiteName,
      passRate,
      totalCases,
      passedCases,
      failedCases,
      cases: evaluated,
      timestamp: new Date().toISOString(),
    }
  }

  /**
   * Serialise a suite result to promptfoo-compatible JSONL rows.
   *
   * Promptfoo expects each line to be a JSON object with at least
   * `prompt`, `ideal`, `output` fields.  We add `passed` and a
   * `_suite` marker for downstream filtering.
   */
  toPromptfooJsonl(result: EvalResult): string {
    return result.cases
      .map((c) =>
        JSON.stringify({
          prompt: c.input,
          ideal: c.expectedOutput,
          output: c.actualOutput,
          passed: c.passed,
          _suite: result.suiteName,
          _timestamp: result.timestamp,
        } satisfies JsonlRow),
      )
      .join('\n')
  }

  /**
   * Parse promptfoo JSONL back into an EvalResult (lossy — only the
   * fields we care about).
   */
  fromPromptfooJsonl(
    suiteName: string,
    jsonl: string,
  ): EvalResult {
    const lines = jsonl
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)

    const cases: EvalCase[] = lines.map((line) => {
      const row: JsonlRow = JSON.parse(line)
      return {
        input: row.prompt,
        expectedOutput: row.ideal,
        actualOutput: row.output,
        passed: row.passed,
        metadata: { _suite: row._suite, _timestamp: row._timestamp },
      }
    })

    const totalCases = cases.length
    const passedCases = cases.filter((c) => c.passed).length
    const failedCases = totalCases - passedCases
    const passRate = totalCases > 0 ? passedCases / totalCases : 0

    return {
      suiteName,
      passRate,
      totalCases,
      passedCases,
      failedCases,
      cases,
      timestamp: new Date().toISOString(),
    }
  }
}

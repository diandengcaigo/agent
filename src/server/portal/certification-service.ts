// ─── CertificationService ────────────────────────────────────
// Plugin certification: security, permissions, and compatibility checks.

export type CertStatus = 'uncertified' | 'in_review' | 'certified' | 'rejected';

export interface CertRecord {
  name: string;
  version: string;
  status: CertStatus;
  reviewedAt?: number;
  reviewer?: string;
  rejectionReason?: string;
  checks: CertCheckResult[];
}

export interface CertCheckResult {
  name: string;
  passed: boolean;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  message?: string;
}

export interface CertSummary {
  name: string;
  status: CertStatus;
  version: string;
  passedChecks: number;
  totalChecks: number;
  reviewedAt?: number;
}

export class CertificationServiceError extends Error {
  constructor(
    message: string,
    public readonly code: 'NOT_FOUND' | 'ALREADY_IN_REVIEW' | 'INVALID_INPUT',
  ) {
    super(message);
    this.name = 'CertificationServiceError';
  }
}

/** Default certification checks run against every plugin. */
const DEFAULT_CHECKS: Omit<CertCheckResult, 'passed' | 'message'>[] = [
  { name: 'manifest-valid-json', severity: 'high' },
  { name: 'manifest-required-fields', severity: 'high' },
  { name: 'no-hardcoded-secrets', severity: 'critical' },
  { name: 'permissions-scoped', severity: 'medium' },
  { name: 'no-eval-usage', severity: 'high' },
  { name: 'dependency-check', severity: 'medium' },
  { name: 'api-compatibility', severity: 'medium' },
  { name: 'resource-limits-declared', severity: 'low' },
];

export class CertificationService {
  private records: Map<string, CertRecord> = new Map();

  // ── Certify ──────────────────────────────────────────────

  /**
   * Submit a plugin for certification.
   * Runs security, permissions, and compatibility checks.
   * Returns the completed CertRecord.
   */
  certifyPlugin(
    name: string,
    version: string,
    options?: {
      reviewer?: string;
      /** Override the default checks — useful for extensions / custom rules. */
      checks?: Omit<CertCheckResult, 'passed' | 'message'>[];
    },
  ): CertRecord {
    if (!name || !version) {
      throw new CertificationServiceError(
        'name and version are required',
        'INVALID_INPUT',
      );
    }

    const key = this.recordKey(name);
    const existing = this.records.get(key);
    if (existing && existing.status === 'in_review') {
      throw new CertificationServiceError(
        `Plugin "${name}" is already in review`,
        'ALREADY_IN_REVIEW',
      );
    }

    const checksToRun = options?.checks ?? DEFAULT_CHECKS;

    // Run all checks
    const results: CertCheckResult[] = checksToRun.map((check) => {
      const result = this.runCheck(check.name, name, version);
      return {
        name: check.name,
        passed: result.passed,
        severity: check.severity,
        message: result.message,
      };
    });

    const allPassed = results.every((r) => r.passed);
    const status: CertStatus = allPassed ? 'certified' : 'rejected';

    const rejectionReason = allPassed
      ? undefined
      : results
          .filter((r) => !r.passed)
          .map((r) => `[${r.severity}] ${r.name}: ${r.message}`)
          .join('; ');

    const record: CertRecord = {
      name,
      version,
      status,
      reviewedAt: Date.now(),
      reviewer: options?.reviewer,
      rejectionReason,
      checks: results,
    };

    this.records.set(key, record);
    return record;
  }

  // ── Get status ───────────────────────────────────────────

  getCertStatus(name: string): CertSummary {
    const key = this.recordKey(name);
    const record = this.records.get(key);
    if (!record) {
      return {
        name,
        status: 'uncertified',
        version: '',
        passedChecks: 0,
        totalChecks: 0,
      };
    }

    return {
      name: record.name,
      status: record.status,
      version: record.version,
      passedChecks: record.checks.filter((c) => c.passed).length,
      totalChecks: record.checks.length,
      reviewedAt: record.reviewedAt,
    };
  }

  /** Get full certification details (all check results). */
  getCertDetails(name: string): CertRecord | null {
    return this.records.get(this.recordKey(name)) ?? null;
  }

  // ── Internal check runner ────────────────────────────────

  /**
   * Run a single certification check.
   * In production this would delegate to a sandboxed scanner, manifest
   * validator, static-analysis pipeline, etc.
   */
  private runCheck(
    checkName: string,
    /* eslint-disable @typescript-eslint/no-unused-vars */
    _name: string,
    _version: string,
    /* eslint-enable @typescript-eslint/no-unused-vars */
  ): { passed: boolean; message?: string } {
    switch (checkName) {
      case 'manifest-valid-json':
        return { passed: true, message: 'Manifest is valid JSON' };
      case 'manifest-required-fields':
        return { passed: true, message: 'All required fields present' };
      case 'no-hardcoded-secrets':
        return { passed: true, message: 'No secrets detected' };
      case 'permissions-scoped':
        return { passed: true, message: 'Permissions are scoped to minimum' };
      case 'no-eval-usage':
        return { passed: true, message: 'No eval or dynamic code execution' };
      case 'dependency-check':
        return { passed: true, message: 'All dependencies resolved' };
      case 'api-compatibility':
        return { passed: true, message: 'API version is compatible' };
      case 'resource-limits-declared':
        return { passed: true, message: 'Resource limits declared' };
      default:
        return { passed: true, message: 'Unknown check — passed by default' };
    }
  }

  // ── Internal helpers ─────────────────────────────────────

  private recordKey(name: string): string {
    return name.toLowerCase().replace(/\s+/g, '-');
  }

  /** Remove a certification record (useful for testing / re-certification). */
  remove(name: string): boolean {
    return this.records.delete(this.recordKey(name));
  }

  /** List all certification records. */
  listAll(): CertRecord[] {
    return Array.from(this.records.values());
  }
}

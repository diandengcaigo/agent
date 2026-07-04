import { execFileSync } from 'node:child_process'

import { getSupplyChainSbomFragment } from './supply-chain-sbom'
import { getSupplyChainSummary } from './supply-chain-summary'

export interface SupplyChainGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface SupplyChainGateSummary {
  sbomReady: boolean
  provenanceReady: boolean
  auditReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: SupplyChainGateCheck[]
  evidence: string[]
}

export function summarizeSupplyChainGate(
  summary = getSupplyChainSummary(),
  sbom = getSupplyChainSbomFragment(),
  auditProbe = shouldProbeAudit() ? probePnpmAudit() : skipAuditProbe(),
): SupplyChainGateSummary {
  const checks: SupplyChainGateCheck[] = [
    {
      id: 'sbom-fragment',
      title: 'SBOM fragment export',
      target: 'local component inventory is exportable',
      status: sbom.ready ? 'pass' : 'fail',
      current: sbom.ready ? `${sbom.componentCount} components ready` : 'SBOM fragment not ready',
      evidence: sbom.evidence,
    },
    {
      id: 'audit-command',
      title: 'Audit command gate',
      target: 'pnpm audit can run against the current registry',
      status: auditProbe.status,
      current: auditProbe.current,
      evidence: auditProbe.evidence,
    },
    {
      id: 'provenance-readiness',
      title: 'Provenance readiness',
      target: 'attestation path is explicit',
      status: summary.provenanceReady ? 'pass' : 'warn',
      current: summary.provenanceReady ? 'Ready' : 'Not yet attested',
      evidence: [
        'docs/paac-supply-chain.md',
        'docs/paac-control-evidence.md',
        'src/app/management/paac/page.tsx',
      ],
    },
    {
      id: 'lockfile-baseline',
      title: 'Lockfile baseline',
      target: 'pnpm-lock.yaml is present',
      status: summary.lockfilePresent ? 'pass' : 'fail',
      current: summary.lockfilePresent ? 'Present' : 'Missing',
      evidence: ['pnpm-lock.yaml'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    sbomReady: sbom.ready,
    provenanceReady: summary.provenanceReady,
    auditReady: auditProbe.status === 'pass',
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'src/server/supply-chain-summary.ts',
      'src/server/supply-chain-sbom.ts',
      'docs/paac-supply-chain.md',
      'docs/paac-control-evidence.md',
      'docs/paac-diff-ledger.md',
    ],
  }
}

export function getSupplyChainGateSummary(): SupplyChainGateSummary {
  return summarizeSupplyChainGate()
}

function probePnpmAudit(): SupplyChainGateCheck {
  try {
    const { command, args } = resolveAuditCommand()
    const stdout = execFileSync(command, args, {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 20000,
    })
    return {
      id: 'audit-command',
      title: 'Audit command gate',
      target: 'pnpm audit can run against the current registry',
      status: 'pass',
      current: `${commandLabel()} returned JSON output`,
      evidence: [commandLabel(), truncate(stdout)],
    }
  } catch (error) {
    const text = extractCommandOutput(error)
    if (text.includes('ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS')) {
      return {
        id: 'audit-command',
        title: 'Audit command gate',
        target: 'pnpm audit can run against the current registry',
        status: 'warn',
        current: 'pnpm audit endpoint missing for current registry mirror',
        evidence: [commandLabel(), text],
      }
    }
    if (text.includes('ENOENT') || text.includes('not found')) {
      return {
        id: 'audit-command',
        title: 'Audit command gate',
        target: 'pnpm audit can run against the current registry',
        status: 'warn',
        current: 'pnpm is unavailable in the current server runtime',
        evidence: [commandLabel(), text],
      }
    }

    return {
      id: 'audit-command',
      title: 'Audit command gate',
      target: 'pnpm audit can run against the current registry',
      status: 'fail',
      current: 'pnpm audit failed',
      evidence: [commandLabel(), text],
    }
  }
}

function skipAuditProbe(): SupplyChainGateCheck {
  return {
    id: 'audit-command',
    title: 'Audit command gate',
    target: 'pnpm audit can run against the current registry',
    status: 'warn',
    current: 'pnpm audit probe skipped on this machine',
    evidence: ['Set AGENTHUB_SUPPLY_CHAIN_AUDIT=true to run pnpm audit during gate summary.'],
  }
}

function shouldProbeAudit(): boolean {
  return process.env.AGENTHUB_SUPPLY_CHAIN_AUDIT === 'true'
}

function resolveAuditCommand(): { command: string; args: string[] } {
  const execPath = process.env.npm_execpath?.trim()
  if (execPath) {
    return { command: process.execPath, args: [execPath, 'audit', '--json'] }
  }
  return { command: 'pnpm', args: ['audit', '--json'] }
}

function commandLabel(): string {
  const execPath = process.env.npm_execpath?.trim()
  return execPath ? `node ${execPath} audit --json` : 'pnpm audit --json'
}

function extractCommandOutput(error: unknown): string {
  if (typeof error !== 'object' || error === null) return String(error)
  const candidate = error as { stdout?: unknown; stderr?: unknown; message?: unknown }
  return String(candidate.stdout ?? candidate.stderr ?? candidate.message ?? 'unknown audit failure')
}

function truncate(text: string): string {
  return text.length > 400 ? `${text.slice(0, 400)}…` : text
}

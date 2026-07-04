import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export interface PaacComposeGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface PaacComposeGateSummary {
  configReady: boolean
  daemonReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacComposeGateCheck[]
  evidence: string[]
}

export function summarizePaacComposeGate(
  dockerfileText = readText('Dockerfile'),
  composeText = readText('docker-compose.yml'),
  configProbe = shouldProbeDockerCompose() ? probeDockerComposeConfig() : skipDockerComposeProbe(),
  daemonProbe = shouldProbeDockerCompose() ? probeDockerDaemon() : skipDockerDaemonProbe(),
): PaacComposeGateSummary {
  const checks: PaacComposeGateCheck[] = [
    {
      id: 'dockerfile-baseline',
      title: 'Dockerfile baseline',
      target: 'runtime image and healthcheck are defined',
      status: hasDockerfileSignals(dockerfileText) ? 'pass' : 'fail',
      current: hasDockerfileSignals(dockerfileText) ? 'Dockerfile exposes runtime baseline' : 'Dockerfile baseline incomplete',
      evidence: ['Dockerfile'],
    },
    {
      id: 'compose-baseline',
      title: 'Compose baseline',
      target: 'compose file defines service, ports, volume, and healthcheck',
      status: hasComposeSignals(composeText) ? 'pass' : 'fail',
      current: hasComposeSignals(composeText) ? 'docker-compose.yml defines the local service stack' : 'docker-compose.yml baseline incomplete',
      evidence: ['docker-compose.yml'],
    },
    {
      id: 'compose-config',
      title: 'Compose config',
      target: 'docker compose config renders successfully',
      status: configProbe.status,
      current: configProbe.current,
      evidence: configProbe.evidence,
    },
    {
      id: 'daemon-readiness',
      title: 'Docker daemon readiness',
      target: 'docker daemon is available for image build',
      status: daemonProbe.status,
      current: daemonProbe.current,
      evidence: daemonProbe.evidence,
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    configReady: configProbe.status === 'pass' && hasComposeSignals(composeText) && hasDockerfileSignals(dockerfileText),
    daemonReady: daemonProbe.status === 'pass',
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'Dockerfile',
      'docker-compose.yml',
      'docs/runbooks/paac-compose-deploy.md',
      'docs/AgentHub-v2.1-roadmap.md',
      'docs/paac-diff-ledger.md',
    ],
  }
}

export function getPaacComposeGateSummary(): PaacComposeGateSummary {
  return summarizePaacComposeGate()
}

function shouldProbeDockerCompose(): boolean {
  return process.env.AGENTHUB_DOCKER_COMPOSE_PROBE === 'true'
}

function probeDockerComposeConfig(): PaacComposeGateCheck {
  try {
    const stdout = execFileSync('docker', ['compose', 'config'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30000,
    })
    return {
      id: 'compose-config',
      title: 'Compose config',
      target: 'docker compose config renders successfully',
      status: 'pass',
      current: 'docker compose config rendered successfully',
      evidence: [truncate(stdout)],
    }
  } catch (error) {
    const text = extractCommandOutput(error)
    return {
      id: 'compose-config',
      title: 'Compose config',
      target: 'docker compose config renders successfully',
      status: 'fail',
      current: 'docker compose config failed',
      evidence: [text],
    }
  }
}

function skipDockerComposeProbe(): PaacComposeGateCheck {
  return {
    id: 'compose-config',
    title: 'Compose config',
    target: 'docker compose config renders successfully',
    status: 'warn',
    current: 'docker compose config probe skipped on this machine',
    evidence: ['Set AGENTHUB_DOCKER_COMPOSE_PROBE=true to run docker compose config during gate summary.'],
  }
}

function probeDockerDaemon(): PaacComposeGateCheck {
  try {
    const stdout = execFileSync('docker', ['version'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 20000,
    })
    return {
      id: 'daemon-readiness',
      title: 'Docker daemon readiness',
      target: 'docker daemon is available for image build',
      status: 'pass',
      current: 'Docker daemon reachable',
      evidence: [truncate(stdout)],
    }
  } catch (error) {
    const text = extractCommandOutput(error)
    if (text.toLowerCase().includes('failed to connect to the docker api')) {
      return {
        id: 'daemon-readiness',
        title: 'Docker daemon readiness',
        target: 'docker daemon is available for image build',
        status: 'warn',
        current: 'Docker daemon not available on this machine',
        evidence: [text],
      }
    }
    return {
      id: 'daemon-readiness',
      title: 'Docker daemon readiness',
      target: 'docker daemon is available for image build',
      status: 'fail',
      current: 'Docker daemon probe failed',
      evidence: [text],
    }
  }
}

function skipDockerDaemonProbe(): PaacComposeGateCheck {
  return {
    id: 'daemon-readiness',
    title: 'Docker daemon readiness',
    target: 'docker daemon is available for image build',
    status: 'warn',
    current: 'Docker daemon probe skipped on this machine',
    evidence: ['Set AGENTHUB_DOCKER_COMPOSE_PROBE=true to run docker version during gate summary.'],
  }
}

function hasDockerfileSignals(text: string): boolean {
  const normalized = text.toLowerCase()
  return ['from node:22-alpine', 'healthcheck', 'expose 3000', 'agenthub_data_dir', 'cmd ["node", "server.js"]']
    .every((snippet) => normalized.includes(snippet.toLowerCase()))
}

function hasComposeSignals(text: string): boolean {
  const normalized = text.toLowerCase()
  return ['services:', 'agenthub:', 'ports:', 'volumes:', 'healthcheck:'].every((snippet) =>
    normalized.includes(snippet.toLowerCase()),
  )
}

function readText(relPath: string): string {
  try {
    return readFileSync(join(process.cwd(), relPath), 'utf8')
  } catch {
    return ''
  }
}

function extractCommandOutput(error: unknown): string {
  if (typeof error !== 'object' || error === null) return String(error)
  const candidate = error as { stdout?: unknown; stderr?: unknown; message?: unknown }
  return [candidate.stdout, candidate.stderr, candidate.message]
    .filter((part) => part !== undefined && part !== null && String(part).trim().length > 0)
    .map((part) => String(part))
    .join('\n')
    .trim()
    || 'unknown compose failure'
}

function truncate(text: string): string {
  return text.length > 400 ? `${text.slice(0, 400)}…` : text
}

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

import { currentPlatform, type Platform } from '@/server/platform'
import { getInternalToolToken } from '@/server/internal-tool-auth'

/**
 * 跨 adapter / 工具共享的安全策略。
 *
 * 黑名单来自 specs/11-platform.md「命令黑名单」节，按宿主平台分支：
 * POSIX (macOS/Linux) 与 Windows 各一套。Bash 工具 (`src/server/tools/bash.ts`)
 * 与 Claude Code adapter (`src/server/adapters/claude-code-adapter.ts`)
 * 在执行 / 放行 shell 命令前都要走一遍。
 *
 * 新增 / 调整规则时同步 specs/11-platform.md 与 CLAUDE.md §5.2。
 */

const SHARED_BANNED: RegExp[] = []

const POSIX_BANNED: RegExp[] = [
  /\brm\s+-rf\s+\//,
  /\bsudo\b/,
  /\bchmod\s+\d{3,4}\s+\//,
  /:\(\)\{\s*:\|:&\s*\}/, // fork bomb
  /curl\s+[^|]*\|\s*(bash|sh)/,
  /wget\s+[^|]*\|\s*(bash|sh)/,
  /\beval\b/,
  /\bexec\b\s+/,
]

const WINDOWS_BANNED: RegExp[] = [
  /\b(del|erase)\s+\/[fsq\s/]*[a-z]:\\?/i,
  /\brd\s+\/[sq\s/]*[a-z]:\\?/i,
  /\bRemove-Item\b[^|;]*-Recurse[^|;]*-Force/i,
  /\bRemove-Item\b[^|;]*-Force[^|;]*-Recurse/i,
  /\bri\b[^|;]*-Recurse[^|;]*-Force/i,
  // PowerShell 上 `rm` / `rmdir` / `erase` 都是 Remove-Item 的 alias，单独拦 —— ri 已在上方
  /\brm\b[^|;]*-Recurse[^|;]*-Force/i,
  /\brm\b[^|;]*-Force[^|;]*-Recurse/i,
  /\brmdir\b[^|;]*-Recurse[^|;]*-Force/i,
  /\brmdir\b[^|;]*-Force[^|;]*-Recurse/i,
  /\bformat\s+[a-z]:/i,
  /\bshutdown\b/i,
  /\brestart-computer\b/i,
  /\bstop-computer\b/i,
  /\breg\s+delete\b/i,
  /\bRemove-ItemProperty\b/i,
  /\btaskkill\b[^|;]*\/im\s*\*/i,
  /\bStop-Process\b[^|;]*-Force[^|;]*\*/i,
  /Invoke-Expression\s*\(\s*(Invoke-WebRequest|iwr|curl|wget)/i,
  /\biex\b\s*\(\s*(iwr|curl|wget|Invoke-WebRequest)/i,
  /Set-ExecutionPolicy\s+(Unrestricted|Bypass)/i,
  /\bbcdedit\b/i,
  /\bdiskpart\b/i,
  /\bcipher\s+\/w/i,
]

const WORKLOAD_IDENTITY_CLOCK_SKEW_MS = 60_000
const WORKLOAD_IDENTITY_ENV = 'AGENTHUB_WORKLOAD_IDENTITY_SECRET'
const WORKLOAD_IDENTITY_KEY_ID = 'local-runtime'
const WORKLOAD_IDENTITY_ALGORITHM = 'HS256' as const

export interface WorkloadIdentityClaims {
  version: 1
  projectId: string
  subject: string
  audience: string
  scope: string[]
  issuedAt: number
  expiresAt: number
  nonce: string
  jti: string
  issuer: string
  actorType?: string | null
  actorId?: string | null
  conversationId?: string | null
  runId?: string | null
}

export interface SignedWorkloadIdentityEnvelope {
  algorithm: typeof WORKLOAD_IDENTITY_ALGORITHM
  keyId: string
  claims: WorkloadIdentityClaims
  signature: string
}

export interface CreateWorkloadIdentityEnvelopeInput {
  projectId: string
  subject: string
  audience: string
  scope?: string[]
  ttlMs?: number
  issuer?: string
  actorType?: string | null
  actorId?: string | null
  conversationId?: string | null
  runId?: string | null
  now?: number
}

export type WorkloadIdentityVerificationReason =
  | 'INVALID_ALGORITHM'
  | 'INVALID_SIGNATURE'
  | 'INVALID_CLAIMS'
  | 'PROJECT_MISMATCH'
  | 'AUDIENCE_MISMATCH'
  | 'SUBJECT_MISMATCH'
  | 'ISSUER_MISMATCH'
  | 'NOT_YET_VALID'
  | 'EXPIRED'

export type WorkloadIdentityVerificationResult =
  | { ok: true; claims: WorkloadIdentityClaims }
  | { ok: false; reason: WorkloadIdentityVerificationReason }

export function getBannedPatterns(platform: Platform = currentPlatform()): RegExp[] {
  return [...SHARED_BANNED, ...(platform === 'windows' ? WINDOWS_BANNED : POSIX_BANNED)]
}

/** 命中黑名单的返回值；调用方据此 deny。null 表示未命中。 */
export function findBannedPattern(command: string, platform?: Platform): RegExp | null {
  for (const pat of getBannedPatterns(platform)) {
    if (pat.test(command)) return pat
  }
  return null
}

export function createSignedWorkloadIdentityEnvelope(
  input: CreateWorkloadIdentityEnvelopeInput,
): SignedWorkloadIdentityEnvelope {
  const now = input.now ?? Date.now()
  const ttlMs = normalizeTtlMs(input.ttlMs)
  const claims: WorkloadIdentityClaims = {
    version: 1,
    projectId: input.projectId,
    subject: normalizeRequiredText(input.subject, 'subject'),
    audience: normalizeRequiredText(input.audience, 'audience'),
    scope: normalizeScope(input.scope),
    issuedAt: now,
    expiresAt: now + ttlMs,
    nonce: randomUUID(),
    jti: randomUUID(),
    issuer: normalizeRequiredText(input.issuer ?? 'agenthub', 'issuer'),
    actorType: input.actorType ?? null,
    actorId: input.actorId ?? null,
    conversationId: input.conversationId ?? null,
    runId: input.runId ?? null,
  }

  return {
    algorithm: WORKLOAD_IDENTITY_ALGORITHM,
    keyId: WORKLOAD_IDENTITY_KEY_ID,
    claims,
    signature: signWorkloadIdentityClaims(claims),
  }
}

export function verifySignedWorkloadIdentityEnvelope(
  envelope: SignedWorkloadIdentityEnvelope,
  options: {
    expectedProjectId?: string
    expectedAudience?: string
    expectedSubject?: string
    expectedIssuer?: string
    now?: number
  } = {},
): WorkloadIdentityVerificationResult {
  const claims = envelope.claims
  if (envelope.algorithm !== WORKLOAD_IDENTITY_ALGORITHM) {
    return { ok: false, reason: 'INVALID_ALGORITHM' }
  }
  if (!isSameSignature(signWorkloadIdentityClaims(claims), envelope.signature)) {
    return { ok: false, reason: 'INVALID_SIGNATURE' }
  }
  if (!claims || claims.version !== 1 || !claims.jti || !claims.nonce || !claims.projectId) {
    return { ok: false, reason: 'INVALID_CLAIMS' }
  }

  const now = options.now ?? Date.now()
  if (options.expectedProjectId && claims.projectId !== options.expectedProjectId) {
    return { ok: false, reason: 'PROJECT_MISMATCH' }
  }
  if (options.expectedAudience && claims.audience !== options.expectedAudience) {
    return { ok: false, reason: 'AUDIENCE_MISMATCH' }
  }
  if (options.expectedSubject && claims.subject !== options.expectedSubject) {
    return { ok: false, reason: 'SUBJECT_MISMATCH' }
  }
  if (options.expectedIssuer && claims.issuer !== options.expectedIssuer) {
    return { ok: false, reason: 'ISSUER_MISMATCH' }
  }
  if (claims.issuedAt > now + WORKLOAD_IDENTITY_CLOCK_SKEW_MS) {
    return { ok: false, reason: 'NOT_YET_VALID' }
  }
  if (claims.expiresAt <= now) {
    return { ok: false, reason: 'EXPIRED' }
  }

  return { ok: true, claims }
}

function signWorkloadIdentityClaims(claims: WorkloadIdentityClaims): string {
  return createHmac('sha256', getWorkloadIdentitySecret())
    .update(serializeWorkloadIdentityClaims(claims))
    .digest('hex')
}

function serializeWorkloadIdentityClaims(claims: WorkloadIdentityClaims): string {
  return JSON.stringify({
    version: claims.version,
    projectId: claims.projectId,
    subject: claims.subject,
    audience: claims.audience,
    scope: claims.scope,
    issuedAt: claims.issuedAt,
    expiresAt: claims.expiresAt,
    nonce: claims.nonce,
    jti: claims.jti,
    issuer: claims.issuer,
    actorType: claims.actorType ?? null,
    actorId: claims.actorId ?? null,
    conversationId: claims.conversationId ?? null,
    runId: claims.runId ?? null,
  })
}

function normalizeScope(scope?: string[]): string[] {
  if (!scope || scope.length === 0) return []
  return scope.map((item) => normalizeRequiredText(item, 'scope'))
}

function normalizeTtlMs(ttlMs?: number): number {
  const value = ttlMs ?? 5 * 60_000
  if (!Number.isInteger(value) || value <= 0 || value > 30 * 60_000) {
    throw new Error('workload identity ttlMs must be a positive integer <= 1800000')
  }
  return value
}

function normalizeRequiredText(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new Error(`workload identity ${label} is required`)
  }
  return trimmed
}

function getWorkloadIdentitySecret(): string {
  return process.env[WORKLOAD_IDENTITY_ENV]?.trim() || getInternalToolToken()
}

function isSameSignature(expected: string, actual: string): boolean {
  if (!isHexString(expected) || !isHexString(actual) || expected.length !== actual.length) {
    return false
  }
  const expectedBuffer = Buffer.from(expected, 'hex')
  const actualBuffer = Buffer.from(actual, 'hex')
  return expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer)
}

function isHexString(value: string): boolean {
  return value.length > 0 && value.length % 2 === 0 && /^[0-9a-f]+$/i.test(value)
}

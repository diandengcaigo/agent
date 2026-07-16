import { accessSync, constants, existsSync, lstatSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

import type { WorkspaceRow } from '@/db/schema'
import { IS_WINDOWS } from '@/server/platform'

export class WorkspacePathError extends Error {
  constructor(
    message: string,
    public readonly code: 'PATH_OUTSIDE_WORKSPACE' | 'PATH_OUTSIDE_ALLOWLIST',
  ) {
    super(message)
    this.name = 'WorkspacePathError'
  }
}

export class BoundPathValidationError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'BOUND_PATH_WINDOWS_ABSOLUTE_REQUIRED'
      | 'BOUND_PATH_NOT_ABSOLUTE'
      | 'BOUND_PATH_NOT_FOUND'
      | 'BOUND_PATH_NOT_DIRECTORY'
      | 'BOUND_PATH_NOT_READABLE_WRITABLE'
      | 'BOUND_PATH_NOT_ALLOWED',
  ) {
    super(message)
    this.name = 'BoundPathValidationError'
  }
}

/**
 * workspace 模式相关 helper：
 *  - getEffectiveCwd：决定 bash / fs 工具的 cwd（local 模式用 boundPath，sandbox 用 rootPath）
 *  - assertPathWithinWorkspace：把工具入参的路径解析到 effective cwd 子树内，越权抛错
 *  - isPathSafe：拒绝明显敏感的系统 / 用户隐私目录（创建会话时校验 boundPath；listdir API 校验导航目标）
 *  - isPathWithin：跨平台路径包含判断（Windows 大小写不敏感）—— 详见 specs/11-platform.md
 */

export function getEffectiveCwd(workspace: WorkspaceRow): string {
  if (workspace.mode === 'local' && workspace.boundPath) {
    return workspace.boundPath
  }
  return workspace.rootPath
}

export function validateWorkspaceBoundPath(rawBoundPath: string): string {
  const raw = rawBoundPath.trim()
  if (!raw) {
    throw new BoundPathValidationError('boundPath must not be empty', 'BOUND_PATH_NOT_ABSOLUTE')
  }

  if (IS_WIN && !/^([A-Za-z]:[\\/]|\\\\)/.test(raw)) {
    throw new BoundPathValidationError(
      `boundPath must start with a drive letter or UNC path on Windows: ${raw}`,
      'BOUND_PATH_WINDOWS_ABSOLUTE_REQUIRED',
    )
  }

  const candidate = path.resolve(raw)
  if (!path.isAbsolute(candidate)) {
    throw new BoundPathValidationError('boundPath must be absolute', 'BOUND_PATH_NOT_ABSOLUTE')
  }

  let stat
  try {
    stat = statSync(candidate)
  } catch {
    throw new BoundPathValidationError(`Path does not exist: ${candidate}`, 'BOUND_PATH_NOT_FOUND')
  }

  if (!stat.isDirectory()) {
    throw new BoundPathValidationError(`Not a directory: ${candidate}`, 'BOUND_PATH_NOT_DIRECTORY')
  }

  try {
    accessSync(candidate, constants.R_OK | constants.W_OK)
  } catch {
    throw new BoundPathValidationError(
      `Not readable/writable: ${candidate}`,
      'BOUND_PATH_NOT_READABLE_WRITABLE',
    )
  }

  let canonical: string
  try {
    canonical = realpathSync(candidate)
  } catch {
    throw new BoundPathValidationError(
      `Unable to resolve bound path: ${candidate}`,
      'BOUND_PATH_NOT_ALLOWED',
    )
  }

  if (!isPathSafe(canonical)) {
    throw new BoundPathValidationError(
      `Path is not allowed (system / sensitive directory): ${canonical}`,
      'BOUND_PATH_NOT_ALLOWED',
    )
  }

  return canonical
}

const IS_WIN = IS_WINDOWS

/** 子路径包含判断。Windows 大小写不敏感；POSIX 大小写敏感。 */
export function isPathWithin(child: string, parent: string): boolean {
  const norm = (p: string) => {
    const resolved = path.resolve(p)
    return IS_WIN ? resolved.toLowerCase() : resolved
  }
  const c = norm(child)
  const p = norm(parent)
  return c === p || c.startsWith(p + path.sep)
}

/**
 * 检查路径是否存在 symlink 逃逸 —— 解析 realpath 后确认仍在 workspace 子树内。
 * 如果路径不存在（ENOENT），静默通过（不存在即无逃逸风险）。
 */
export function assertNoSymlinkEscape(absPath: string, workspaceRoot: string): void {
  let realPath: string
  try {
    realPath = realpathSync(absPath)
  } catch {
    // 路径不存在 —— 无 symlink 逃逸风险
    return
  }
  if (!isPathWithin(realPath, workspaceRoot)) {
    throw new WorkspacePathError(
      `Symlink escape detected: symlink at "${absPath}" resolves to "${realPath}" which is outside workspace`,
      'PATH_OUTSIDE_WORKSPACE',
    )
  }
}

function assertNoSymlinkEscapeForWrite(absPath: string, workspaceRoot: string): void {
  const normalizedRoot = path.resolve(workspaceRoot)
  const canonicalRoot = realpathSync(normalizedRoot)
  const normalizedTarget = path.resolve(absPath)
  if (!isPathWithin(normalizedTarget, normalizedRoot)) {
    throw new WorkspacePathError(
      `Path "${absPath}" is outside workspace`,
      'PATH_OUTSIDE_WORKSPACE',
    )
  }

  const targetParent = path.dirname(normalizedTarget)
  const relativeParent = path.relative(normalizedRoot, targetParent)
  const segments = relativeParent ? relativeParent.split(path.sep).filter(Boolean) : []
  let cursor = normalizedRoot
  let deepestExisting = normalizedRoot

  for (const segment of segments) {
    cursor = path.join(cursor, segment)
    if (!existsSync(cursor)) break

    deepestExisting = cursor
    const stat = lstatSync(cursor)
    if (stat.isSymbolicLink()) {
      throw new WorkspacePathError(
        `Symlink escape detected: symlink at "${cursor}" is not allowed for writes`,
        'PATH_OUTSIDE_WORKSPACE',
      )
    }
    if (!stat.isDirectory()) {
      throw new WorkspacePathError(
        `Path component "${cursor}" is not a directory`,
        'PATH_OUTSIDE_WORKSPACE',
      )
    }
  }

  const deepestReal = realpathSync(deepestExisting)
  if (!isPathWithin(deepestReal, canonicalRoot)) {
    throw new WorkspacePathError(
      `Path "${absPath}" resolves outside workspace`,
      'PATH_OUTSIDE_WORKSPACE',
    )
  }

  if (existsSync(normalizedTarget)) {
    const targetStat = lstatSync(normalizedTarget)
    if (targetStat.isSymbolicLink()) {
      throw new WorkspacePathError(
        `Symlink escape detected: target "${normalizedTarget}" is not allowed for writes`,
        'PATH_OUTSIDE_WORKSPACE',
      )
    }
    const realTarget = realpathSync(normalizedTarget)
    if (!isPathWithin(realTarget, canonicalRoot)) {
      throw new WorkspacePathError(
        `Path "${absPath}" resolves outside workspace`,
        'PATH_OUTSIDE_WORKSPACE',
      )
    }
  }
}

export function resolveSafePath(workspace: WorkspaceRow, target: string): string | null {
  const cwd = getEffectiveCwd(workspace)
  const abs = path.isAbsolute(target) ? path.resolve(target) : path.resolve(cwd, target)
  if (!isPathWithin(abs, cwd)) return null
  try {
    assertNoSymlinkEscape(abs, cwd)
  } catch {
    return null
  }
  return abs
}

export function resolveSafeWritePath(workspace: WorkspaceRow, target: string): string | null {
  const cwd = getEffectiveCwd(workspace)
  const abs = path.isAbsolute(target) ? path.resolve(target) : path.resolve(cwd, target)
  if (!isPathWithin(abs, cwd)) return null
  try {
    assertNoSymlinkEscapeForWrite(abs, cwd)
  } catch {
    return null
  }
  return abs
}

export function assertPathWithinWorkspace(workspace: WorkspaceRow, target: string): string {
  const resolved = resolveSafePath(workspace, target)
  if (!resolved) {
    throw new WorkspacePathError(`Path "${target}" is outside workspace`, 'PATH_OUTSIDE_WORKSPACE')
  }
  // 额外显式调用 assertNoSymlinkEscape，覆盖 resolveSafePath 不做逃逸检测的场景
  assertNoSymlinkEscape(resolved, getEffectiveCwd(workspace))
  return resolved
}

export function assertPathWithinWorkspaceForWrite(workspace: WorkspaceRow, target: string): string {
  const resolved = resolveSafeWritePath(workspace, target)
  if (!resolved) {
    throw new WorkspacePathError(`Path "${target}" is outside workspace`, 'PATH_OUTSIDE_WORKSPACE')
  }
  return resolved
}

export function resolveAllowedWorkspacePath(
  workspace: WorkspaceRow,
  target: string,
  allowlist: readonly string[] | null | undefined,
): string | null {
  const resolved = resolveSafePath(workspace, target)
  if (!resolved) return null

  const hasConfiguredAllowlist = !!allowlist?.some((entry) => entry.trim())
  const normalizedAllowlist = normalizeWorkspacePathAllowlist(workspace, allowlist)
  if (normalizedAllowlist.length === 0) return hasConfiguredAllowlist ? null : resolved
  return normalizedAllowlist.some((entry) => isPathWithin(resolved, entry)) ? resolved : null
}

export function resolveAllowedWorkspaceWritePath(
  workspace: WorkspaceRow,
  target: string,
  allowlist: readonly string[] | null | undefined,
): string | null {
  const resolved = resolveSafeWritePath(workspace, target)
  if (!resolved) return null

  const hasConfiguredAllowlist = !!allowlist?.some((entry) => entry.trim())
  const normalizedAllowlist = normalizeWorkspacePathAllowlist(workspace, allowlist)
  if (normalizedAllowlist.length === 0) return hasConfiguredAllowlist ? null : resolved
  return normalizedAllowlist.some((entry) => isPathWithin(resolved, entry)) ? resolved : null
}

export function assertPathWithinWorkspaceAllowlist(
  workspace: WorkspaceRow,
  target: string,
  allowlist: readonly string[] | null | undefined,
): string {
  const hasConfiguredAllowlist = !!allowlist?.some((entry) => entry.trim())
  const safePath = resolveSafePath(workspace, target)
  if (!safePath) {
    throw new WorkspacePathError(`Path "${target}" is outside workspace`, 'PATH_OUTSIDE_WORKSPACE')
  }
  const resolved = resolveAllowedWorkspacePath(workspace, target, allowlist)
  if (!resolved) {
    throw new WorkspacePathError(
      hasConfiguredAllowlist
        ? `Path "${target}" is outside this agent workspace path allowlist`
        : `Path "${target}" is outside workspace`,
      hasConfiguredAllowlist ? 'PATH_OUTSIDE_ALLOWLIST' : 'PATH_OUTSIDE_WORKSPACE',
    )
  }
  return resolved
}

export function assertPathWithinWorkspaceAllowlistForWrite(
  workspace: WorkspaceRow,
  target: string,
  allowlist: readonly string[] | null | undefined,
): string {
  const hasConfiguredAllowlist = !!allowlist?.some((entry) => entry.trim())
  const safePath = resolveSafeWritePath(workspace, target)
  if (!safePath) {
    throw new WorkspacePathError(`Path "${target}" is outside workspace`, 'PATH_OUTSIDE_WORKSPACE')
  }
  const resolved = resolveAllowedWorkspaceWritePath(workspace, target, allowlist)
  if (!resolved) {
    throw new WorkspacePathError(
      hasConfiguredAllowlist
        ? `Path "${target}" is outside this agent workspace path allowlist`
        : `Path "${target}" is outside workspace`,
      hasConfiguredAllowlist ? 'PATH_OUTSIDE_ALLOWLIST' : 'PATH_OUTSIDE_WORKSPACE',
    )
  }
  return resolved
}

function normalizeWorkspacePathAllowlist(
  workspace: WorkspaceRow,
  allowlist: readonly string[] | null | undefined,
): string[] {
  if (!allowlist || allowlist.length === 0) return []
  const normalized: string[] = []
  for (const raw of allowlist) {
    const entry = raw.trim()
    if (!entry) continue
    const parts = entry.replace(/\\/g, '/').split('/')
    if (parts.some((part) => part === '..')) continue
    const resolved = resolveSafePath(workspace, entry)
    if (resolved) normalized.push(resolved)
  }
  return Array.from(new Set(normalized))
}

// Windows 可用盘符列表，模块级缓存避免重复 statSync
let _cachedDrives: string[] | null = null
function getAvailableDrives(): string[] {
  if (_cachedDrives) return _cachedDrives
  if (!IS_WIN) {
    _cachedDrives = []
    return _cachedDrives
  }
  const drives: string[] = []
  for (let i = 65; i <= 90; i++) {
    const root = `${String.fromCharCode(i)}:\\`
    try {
      statSync(root)
      drives.push(root)
    } catch {
      // drive not present
    }
  }
  _cachedDrives = drives
  return drives
}

function getSystemRoots(): string[] {
  if (!IS_WIN) {
    return ['/etc', '/System', '/usr', '/bin', '/sbin', '/var', '/private', '/Library/Keychains']
  }
  const roots: string[] = []
  for (const drive of getAvailableDrives()) {
    roots.push(
      path.join(drive, 'Windows'),
      path.join(drive, 'Program Files'),
      path.join(drive, 'Program Files (x86)'),
      path.join(drive, '$Recycle.Bin'),
      path.join(drive, 'System Volume Information'),
      path.join(drive, 'Recovery'),
    )
  }
  // %SystemDrive%\ProgramData
  const sysDrive = process.env.SystemDrive || 'C:'
  roots.push(path.join(sysDrive + '\\', 'ProgramData'))
  return roots
}

function getSensitiveSegments(): string[] {
  const shared = ['.ssh', '.aws', '.gcloud', '.kube', '.gnupg', '.docker', '.azure', '.env', '.env.local', '.env.production', '.env.development']
  if (IS_WIN) {
    return [
      ...shared,
      'AppData\\Roaming\\Microsoft\\Credentials',
      'AppData\\Local\\Microsoft\\Credentials',
      'AppData\\Roaming\\Microsoft\\Protect',
      'AppData\\Roaming\\gh',
      'AppData\\Roaming\\Claude',
    ]
  }
  return [
    ...shared,
    '.config/gh',
    'Library/Keychains',
    'Library/Application Support/Code/User',
  ]
}

/**
 * 检查文件名是否以 .env 开头。
 * 匹配 .env, .env.local, .env.production, .env.development 等。
 */
export function isDotEnvFile(absPath: string): boolean {
  return path.basename(absPath).startsWith('.env')
}

/**
 * 拒绝几类明显敏感的目录：
 *  - 用户的 ssh / aws / gcloud / Windows 凭证等
 *  - .env 文件（含 .env.local, .env.production 等）
 *  - 系统级目录（POSIX: /etc, /System, /usr...; Windows: 每盘符的 \\Windows, \\Program Files, \\$Recycle.Bin... + \\ProgramData）
 *  - UNC 设备路径（\\\\?\\ / \\\\.\\）一律拒
 *  - 用户 home 本身（让用户至少进一层）
 *
 * 这是「软安全」—— 不阻止恶意路径（用户都能直接编辑 DB 绕过），只是把
 * 「随手填错」的坑挡掉。
 */
export function isPathSafe(absPath: string): boolean {
  // .env 文件直接拒（通常位于项目根目录，不应被读取）
  if (isDotEnvFile(absPath)) return false
  const home = path.resolve(homedir())
  const normalized = path.resolve(absPath)

  // UNC 设备路径直接拒
  if (IS_WIN && /^\\\\[?.]\\/.test(normalized)) return false
  // 普通 UNC 网络路径（\\server\share）也暂拒
  if (IS_WIN && normalized.startsWith('\\\\')) return false

  // 用户 home 自身不允许（agent 可以在 home 子目录里工作；纯等价比较，不含子路径）
  const homeKey = IS_WIN ? home.toLowerCase() : home
  const normalizedKey = IS_WIN ? normalized.toLowerCase() : normalized
  if (normalizedKey === homeKey) return false

  // 敏感子路径（相对 home）
  for (const seg of getSensitiveSegments()) {
    const sensitive = path.resolve(home, seg)
    if (isPathWithin(normalized, sensitive)) return false
  }

  // 系统根目录
  for (const root of getSystemRoots()) {
    if (isPathWithin(normalized, root)) return false
  }

  return true
}

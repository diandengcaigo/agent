/**
 * VersionTree — 管理 prompt 版本树
 *
 * 职责:
 * 1. 管理 skill 的 prompt 版本历史 (树形结构, 支持分支)
 * 2. getVersionHistory(skillId): 返回指定 skill 的完整版本树
 * 3. diffVersions(v1, v2): 计算两个版本间的 unified diff
 * 4. rollbackTo(skillId, version): 回滚到指定版本
 *
 * POC-2 V10 WP2 — Self-Improvement 增强
 */

// ─── 类型定义 ──────────────────────────────────────────────────

/** 单一版本节点 */
export interface VersionNode {
  /** 版本唯一标识 (如 'v1.0', 'v1.1', 'v2.0') */
  id: string
  /** 所属 skill ID */
  skillId: string
  /** 父版本 ID (根版本为 null) */
  parentId: string | null
  /** 该版本的 prompt 内容 */
  prompt: string
  /** 从父版本到本版本的变异策略 (根版本为 null) */
  mutationStrategy: string | null
  /** 版本创建说明 (如 "Initial version", "Fix timeout" ) */
  description: string
  /** 创建时间戳 */
  createdAt: number
  /** 创建者 (agent ID 或 system) */
  createdBy: string
  /** 版本状态: 'active' | 'superseded' | 'rolled_back' */
  status: 'active' | 'superseded' | 'rolled_back'
}

/** 版本分支 */
export interface VersionBranch {
  /** 分支名 (如 'main', 'experiment-timeout-fix') */
  name: string
  /** 该分支最新版本 ID */
  headVersionId: string
  /** 分支上的版本 ID 列表 (从根到最新) */
  versionIds: string[]
}

/** 完整版本树 */
export interface VersionTreeData {
  /** 所属 skill ID */
  skillId: string
  /** 所有版本节点 (按 created_at 降序) */
  versions: VersionNode[]
  /** 所有分支 */
  branches: VersionBranch[]
  /** 当前激活的版本 ID */
  activeVersionId: string | null
  /** 树的根版本 ID */
  rootVersionId: string | null
}

/** 版本回滚结果 */
export interface RollbackResult {
  /** 回滚是否成功 */
  success: boolean
  /** 回滚到的目标版本 ID */
  targetVersionId: string
  /** 回滚前激活的版本 ID */
  previousVersionId: string | null
  /** 回滚说明 */
  detail: string
  /** 回滚后创建的新版本 ID (回滚会创建一个继承目标 prompt 的新版本) */
  newVersionId: string
}

// ─── 内部状态 ──────────────────────────────────────────────────

/**
 * 内存版本树存储。
 * 键为 skillId, 值为该 skill 的所有版本节点。
 */
const versionStore = new Map<string, VersionNode[]>()

/**
 * 当前激活版本记录。
 * 键为 skillId, 值为当前激活的版本 ID。
 */
const activeVersions = new Map<string, string>()

/**
 * 版本计数器，用于生成唯一版本 ID。
 */
let versionCounter = 0

// ─── 内部工具函数 ──────────────────────────────────────────────

function generateVersionId(): string {
  versionCounter++
  const ts = Date.now().toString(36).slice(-4)
  return `v${versionCounter}.${ts}`
}

function computeUnifiedDiff(original: string, modified: string): string {
  const origLines = original.split('\n')
  const modLines = modified.split('\n')

  // LCS-based diff
  const changes = buildChanges(origLines, modLines)

  if (changes.length === 0) {
    return ''
  }

  // If all changes are context (identical content), return empty
  if (changes.every((c) => c.type === 'ctx')) {
    return ''
  }

  const lines: string[] = []
  lines.push('--- original')
  lines.push('+++ modified')

  // Group into hunks
  let i = 0
  while (i < changes.length) {
    const hunkStart = i
    while (i < changes.length) {
      i++
    }
    const hunkChanges = changes.slice(hunkStart, i)
    const oldStart = hunkChanges[0].oldLine
    const newStart = hunkChanges[0].newLine
    const oldCount = hunkChanges.filter((c) => c.type !== 'add').length
    const newCount = hunkChanges.filter((c) => c.type !== 'del').length

    lines.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`)

    // Context before (max 3 lines)
    const preContext = getContextBefore(origLines, modLines, hunkChanges)
    for (const ctx of preContext) {
      lines.push(' ' + ctx)
    }

    for (const change of hunkChanges) {
      switch (change.type) {
        case 'ctx':
          lines.push(' ' + change.text)
          break
        case 'del':
          lines.push('-' + change.text)
          break
        case 'add':
          lines.push('+' + change.text)
          break
      }
    }
  }

  return lines.join('\n')
}

interface DiffChange {
  type: 'ctx' | 'del' | 'add'
  text: string
  oldLine: number
  newLine: number
}

function buildChanges(origLines: string[], modLines: string[]): DiffChange[] {
  const m = origLines.length
  const n = modLines.length

  // Build LCS dp table
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (origLines[i - 1] === modLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
      }
    }
  }

  // Backtrack
  const changes: DiffChange[] = []
  let i = m
  let j = n
  const temp: DiffChange[] = []

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && origLines[i - 1] === modLines[j - 1]) {
      temp.push({ type: 'ctx', text: origLines[i - 1], oldLine: i, newLine: j })
      i--
      j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      temp.push({ type: 'add', text: modLines[j - 1], oldLine: i + 1, newLine: j })
      j--
    } else if (i > 0) {
      temp.push({ type: 'del', text: origLines[i - 1], oldLine: i, newLine: j + 1 })
      i--
    }
  }

  return temp.reverse()
}

function getContextBefore(
  origLines: string[],
  _modLines: string[],
  changes: DiffChange[],
): string[] {
  const MAX_CONTEXT = 3
  const firstChange = changes[0]

  if (firstChange.oldLine <= 1 && firstChange.newLine <= 1) {
    return []
  }

  const context: string[] = []
  const oldStart = Math.max(0, firstChange.oldLine - MAX_CONTEXT - 1)
  const newStart = Math.max(0, firstChange.newLine - MAX_CONTEXT - 1)

  for (let k = 0; k < MAX_CONTEXT; k++) {
    const oi = oldStart + k
    const ni = newStart + k
    if (oi < origLines.length && ni < _modLines.length && origLines[oi] === _modLines[ni]) {
      context.push(origLines[oi])
    } else {
      break
    }
  }

  return context
}

// ─── VersionTree ──────────────────────────────────────────────

export class VersionTree {
  /**
   * 为指定 skill 创建一个新的 prompt 版本节点。
   *
   * @param skillId - Skill ID
   * @param prompt - 版本对应的 prompt 内容
   * @param description - 版本创建说明
   * @param createdBy - 创建者
   * @param parentVersionId - 父版本 ID (不传则作为根版本)
   * @param mutationStrategy - 变异策略 (不传则为根版本)
   * @returns 创建的版本节点
   */
  createVersion(
    skillId: string,
    prompt: string,
    description: string,
    createdBy: string,
    parentVersionId?: string,
    mutationStrategy?: string,
  ): VersionNode {
    const id = generateVersionId()

    // 如果指定了父版本, 验证其存在
    if (parentVersionId) {
      const versions = versionStore.get(skillId) ?? []
      const parent = versions.find((v) => v.id === parentVersionId)
      if (!parent) {
        throw new Error(
          `Parent version "${parentVersionId}" not found for skill "${skillId}"`,
        )
      }
    }

    const node: VersionNode = {
      id,
      skillId,
      parentId: parentVersionId ?? null,
      prompt,
      mutationStrategy: mutationStrategy ?? null,
      description,
      createdAt: Date.now(),
      createdBy,
      status: 'active',
    }

    // 存储
    const versions = versionStore.get(skillId) ?? []
    versions.push(node)
    versionStore.set(skillId, versions)

    // 更新激活版本
    activeVersions.set(skillId, id)

    // 标记之前的版本为 superseded
    if (parentVersionId) {
      for (const v of versions) {
        if (v.id !== id && v.status === 'active') {
          v.status = 'superseded'
        }
      }
    }

    return node
  }

  /**
   * 获取指定 skill 的完整版本树。
   *
   * @param skillId - Skill ID
   * @returns 版本树数据 (如果没有版本则返回空树)
   */
  getVersionHistory(skillId: string): VersionTreeData {
    const versions = versionStore.get(skillId) ?? []

    if (versions.length === 0) {
      return {
        skillId,
        versions: [],
        branches: [],
        activeVersionId: null,
        rootVersionId: null,
      }
    }

    // 按 created_at 降序排列
    const sorted = [...versions].sort((a, b) => b.createdAt - a.createdAt)

    // 查找根版本
    const root = sorted.find((v) => v.parentId === null)
    const rootVersionId = root?.id ?? null

    // 构建分支
    const branches = this.buildBranches(sorted)

    return {
      skillId,
      versions: sorted,
      branches,
      activeVersionId: activeVersions.get(skillId) ?? null,
      rootVersionId,
    }
  }

  /**
   * 计算两个版本之间的 unified diff。
   *
   * @param v1 - 第一个版本 ID
   * @param v2 - 第二个版本 ID
   * @returns unified diff 字符串
   */
  diffVersions(v1: string, v2: string): string {
    // 跨所有 skill 搜索两个版本
    const allVersions = this.getAllVersions()
    const version1 = allVersions.find((v) => v.id === v1)
    const version2 = allVersions.find((v) => v.id === v2)

    if (!version1) {
      throw new Error(`Version "${v1}" not found`)
    }
    if (!version2) {
      throw new Error(`Version "${v2}" not found`)
    }

    return computeUnifiedDiff(version1.prompt, version2.prompt)
  }

  /**
   * 回滚指定 skill 到指定版本。
   *
   * 不会删除现有版本，而是创建一个新版本（继承目标版本的 prompt），
   * 并标记目标版本及其中间版本为 'rolled_back'。
   *
   * @param skillId - Skill ID
   * @param version - 目标版本 ID
   * @param createdBy - 执行回滚的主体
   * @returns 回滚结果
   */
  rollbackTo(
    skillId: string,
    version: string,
    createdBy: string = 'system',
  ): RollbackResult {
    const versions = versionStore.get(skillId)
    if (!versions || versions.length === 0) {
      throw new Error(`No versions found for skill "${skillId}"`)
    }

    const targetVersion = versions.find((v) => v.id === version)
    if (!targetVersion) {
      throw new Error(
        `Version "${version}" not found for skill "${skillId}"`,
      )
    }

    const previousActiveId = activeVersions.get(skillId) ?? null

    // 如果已经是激活版本，无需回滚
    if (previousActiveId === version) {
      return {
        success: true,
        targetVersionId: version,
        previousVersionId: previousActiveId,
        detail: `版本 "${version}" 已经是当前激活版本，无需回滚`,
        newVersionId: version,
      }
    }

    // 创建一个新版本（继承目标版本的 prompt）
    const newNode = this.createVersion(
      skillId,
      targetVersion.prompt,
      `Rollback to ${version}: ${targetVersion.description}`,
      createdBy,
      targetVersion.id,
      undefined,
    )

    // 标记目标版本和所有被跳过的版本为 rolled_back
    for (const v of versions) {
      if (v.status === 'active' && v.id !== newNode.id) {
        v.status = 'rolled_back'
      }
    }
    // 目标版本恢复为 active（但实际活跃的是新创建的节点）
    targetVersion.status = 'active'

    return {
      success: true,
      targetVersionId: version,
      previousVersionId: previousActiveId,
      detail: `已从版本 "${previousActiveId}" 回滚到 "${version}", 创建新版本 "${newNode.id}"`,
      newVersionId: newNode.id,
    }
  }

  /**
   * 清空所有版本数据（主要用于测试）。
   */
  _clearForTesting(): void {
    versionStore.clear()
    activeVersions.clear()
    versionCounter = 0
  }

  // ─── 内部方法 ──────────────────────────────────────────────

  private buildBranches(versions: VersionNode[]): VersionBranch[] {
    if (versions.length === 0) return []

    // 构建树结构: 子节点按 parentId 分组
    const childrenMap = new Map<string, VersionNode[]>()
    for (const v of versions) {
      if (v.parentId) {
        const children = childrenMap.get(v.parentId) ?? []
        children.push(v)
        childrenMap.set(v.parentId, children)
      }
    }

    // 找根节点
    const roots = versions.filter((v) => v.parentId === null)
    const branches: VersionBranch[] = []

    // 从每个根节点进行 DFS 构建分支
    for (const root of roots) {
      this.traverseBranch(root, childrenMap, [], branches)
    }

    return branches
  }

  private traverseBranch(
    node: VersionNode,
    childrenMap: Map<string, VersionNode[]>,
    path: string[],
    branches: VersionBranch[],
  ): void {
    const currentPath = [...path, node.id]
    const children = childrenMap.get(node.id)

    if (!children || children.length === 0) {
      // 叶子节点，生成一条分支
      const branchName =
        branches.length === 0
          ? 'main'
          : `branch-${node.id}`
      branches.push({
        name: branchName,
        headVersionId: node.id,
        versionIds: currentPath,
      })
      return
    }

    for (const child of children) {
      this.traverseBranch(child, childrenMap, currentPath, branches)
    }
  }

  private getAllVersions(): VersionNode[] {
    const all: VersionNode[] = []
    for (const versions of versionStore.values()) {
      all.push(...versions)
    }
    return all
  }
}

// ─── Singleton ─────────────────────────────────────────────────

/** 全局单例 */
export const versionTree = new VersionTree()

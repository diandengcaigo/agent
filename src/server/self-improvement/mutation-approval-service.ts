/**
 * MutationApprovalService — PAAC 审批集成 for prompt 变异
 *
 * 职责:
 * 1. submitForApproval(mutation): 创建 PAAC 审批请求, 复用 projectApprovals 表
 * 2. onApproved(approvalId): 审批通过 → 应用变体 (创建新 skill_version)
 * 3. onRejected(approvalId): 审批拒绝 → 记录拒绝原因
 *
 * 复用 projectApprovals 表:
 * - approvalType='PROMPT_MUTATION' 存储在 request JSON 中
 * - request JSON 包含: agentId, oldPromptVersion, newPrompt, diff, reason
 *
 * POC-2 Phase 3 — PAAC 审批集成
 */

import { and, desc, eq, sql } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectApprovalRow } from '@/db/schema'
import { newProjectId } from '@/server/ids'
import { PaacApprovalServiceError, createProjectApproval, getProjectApproval, resolveProjectApproval } from '@/server/paac/approvals'
import type { PromptMutation } from './prompt-mutator'

// ─── 常量 ──────────────────────────────────────────────────

/** 自改进项目的显示名称 */
export const SELF_IMPROVEMENT_PROJECT_NAME = 'Self-Improvement (Prompt Mutation)'

/** 自改进项目在 request JSON 中用于标识审批类型的标志 */
export const APPROVAL_TYPE_PROMPT_MUTATION = 'PROMPT_MUTATION'

/** 审批列表默认分页大小 */
export const DEFAULT_PAGE_SIZE = 20

// ─── 类型定义 ──────────────────────────────────────────────

/** 存储在 projectApprovals.request JSON 中的 metadata */
export interface MutationApprovalMetadata {
  approvalType: typeof APPROVAL_TYPE_PROMPT_MUTATION
  agentId: string
  /** 产生变异时的旧 prompt 版本标记 */
  oldPromptVersion?: string | null
  /** 变异后的新 prompt */
  newPrompt: string
  /** Unified diff */
  diff: string
  /** 触发变异的原因描述 (来自 FailureAnalysis) */
  reason: string
  /** 拒绝原因 (审批拒绝时填入) */
  rejectionReason?: string | null
}

/** 变异审批列表项 (API 返回) */
export interface MutationApprovalItem {
  id: string
  status: ProjectApprovalRow['status']
  riskLevel: ProjectApprovalRow['riskLevel']
  metadata: MutationApprovalMetadata
  createdAt: number
  resolvedAt: number | null
  resolvedBy: string | null
  decisionReason: string | null
}

/** 有分页的审批列表 */
export interface PaginatedMutationApprovals {
  items: MutationApprovalItem[]
  total: number
  page: number
  pageSize: number
}

/** 创建变异审批的额外可选项 */
export interface SubmitMutationApprovalOptions {
  /** 旧 prompt 版本标记 (可选覆盖) */
  oldPromptVersion?: string | null
  /** 可选的风险级别 (默认 'medium') */
  riskLevel?: ProjectApprovalRow['riskLevel']
}

// ─── Service ───────────────────────────────────────────────

export class MutationApprovalService {
  private selfImprovementProjectId: string | null = null

  /**
   * 获取或创建自改进项目 ID。
   * 惰性初始化，避免在模块加载时就有副作用。
   */
  private async getOrCreateProjectId(): Promise<string> {
    if (this.selfImprovementProjectId) return this.selfImprovementProjectId

    // 尝试查找已存在的自改进项目
    const existing = await db.query.projects.findFirst({
      where: eq(schema.projects.name, SELF_IMPROVEMENT_PROJECT_NAME),
      columns: { id: true },
    })

    if (existing) {
      this.selfImprovementProjectId = existing.id
      return existing.id
    }

    // 创建新项目
    const id = newProjectId()
    const now = Date.now()

    db.transaction((tx) => {
      tx.insert(schema.projects)
        .values({
          id,
          name: SELF_IMPROVEMENT_PROJECT_NAME,
          goal: '自改进系统 prompt 变异审批',
          status: 'EXECUTING',
          createdAt: now,
          updatedAt: now,
        })
        .run()
    })

    this.selfImprovementProjectId = id
    return id
  }

  /**
   * 提交 prompt 变异审批请求
   *
   * 创建一条 projectApprovals 记录:
   * - status = 'REQUESTED'
   * - 在 request JSON 中存储完整的变异 metadata
   */
  async submitForApproval(
    mutation: PromptMutation,
    options?: SubmitMutationApprovalOptions,
  ): Promise<ProjectApprovalRow> {
    const projectId = await this.getOrCreateProjectId()

    const metadata: MutationApprovalMetadata = {
      approvalType: APPROVAL_TYPE_PROMPT_MUTATION,
      agentId: mutation.agentId,
      newPrompt: mutation.newPrompt,
      diff: mutation.diff,
      reason: mutation.reasoning,
      oldPromptVersion: options?.oldPromptVersion ?? null,
      rejectionReason: null,
    }

    return createProjectApproval({
      projectId,
      riskLevel: options?.riskLevel ?? 'medium',
      request: metadata as unknown as Record<string, unknown>,
    })
  }

  /**
   * 审批通过 — 应用 prompt 变异
   *
   * 1. 验证该 approval 是 PROMPT_MUTATION 类型
   * 2. 标记为 APPROVED
   * 3. 创建新 skill_version 记录 (将 newPrompt 写入)
   * 4. 返回应用结果
   */
  async onApproved(
    approvalId: string,
    resolvedBy: string,
    decisionReason?: string,
  ): Promise<{ approval: ProjectApprovalRow; newPrompt: string }> {
    const approval = await getProjectApproval(approvalId)
    if (!approval) {
      throw new PaacApprovalServiceError(
        `Approval not found: ${approvalId}`,
        'PAAC_APPROVAL_NOT_FOUND',
      )
    }

    const metadata = approval.request as unknown as MutationApprovalMetadata
    if (metadata.approvalType !== APPROVAL_TYPE_PROMPT_MUTATION) {
      throw new PaacApprovalServiceError(
        `Approval ${approvalId} is not a PROMPT_MUTATION type`,
        'PAAC_APPROVAL_INVALID_INPUT',
      )
    }

    // 标记为 APPROVED
    const resolved = await resolveProjectApproval(approvalId, {
      expectedVersion: approval.version,
      status: 'APPROVED',
      resolvedBy,
      decisionReason: decisionReason ?? null,
    })

    // 创建新 skill_version — 将 newPrompt 作为 systemPrompt 写入
    await this.createSkillVersion(
      metadata.agentId,
      metadata.newPrompt,
      metadata.diff,
      resolvedBy,
    )

    return { approval: resolved, newPrompt: metadata.newPrompt }
  }

  /**
   * 审批拒绝 — 记录拒绝原因
   *
   * 1. 验证类型
   * 2. 更新 status 为 REJECTED
   * 3. 在 request JSON 中记录 rejectionReason
   */
  async onRejected(
    approvalId: string,
    resolvedBy: string,
    reason: string,
  ): Promise<ProjectApprovalRow> {
    const approval = await getProjectApproval(approvalId)
    if (!approval) {
      throw new PaacApprovalServiceError(
        `Approval not found: ${approvalId}`,
        'PAAC_APPROVAL_NOT_FOUND',
      )
    }

    const metadata = approval.request as unknown as MutationApprovalMetadata
    if (metadata.approvalType !== APPROVAL_TYPE_PROMPT_MUTATION) {
      throw new PaacApprovalServiceError(
        `Approval ${approvalId} is not a PROMPT_MUTATION type`,
        'PAAC_APPROVAL_INVALID_INPUT',
      )
    }

    // 先在 request JSON 中记录拒绝原因, 然后标记为 REJECTED
    const updatedRequest = {
      ...approval.request,
      rejectionReason: reason,
    } as MutationApprovalMetadata

    await db
      .update(schema.projectApprovals)
      .set({
        request: updatedRequest as unknown as Record<string, unknown>,
        version: approval.version + 1,
      })
      .where(eq(schema.projectApprovals.id, approvalId))

    // 再标记为 REJECTED
    return resolveProjectApproval(approvalId, {
      expectedVersion: approval.version + 1,
      status: 'REJECTED',
      resolvedBy,
      decisionReason: reason,
    })
  }

  /**
   * 查询待审批的 PROMPT_MUTATION 列表 (带分页)
   */
  async listPendingApprovals(
    page: number = 1,
    pageSize: number = DEFAULT_PAGE_SIZE,
    status?: ProjectApprovalRow['status'],
  ): Promise<PaginatedMutationApprovals> {
    const projectId = await this.getOrCreateProjectId()
    const offset = Math.max(0, (page - 1) * pageSize)
    const limit = Math.min(pageSize, 100)

    // 构建条件: 必须以 self-improvement 项目为范围
    const conditions = [eq(schema.projectApprovals.projectId, projectId)]
    if (status) {
      conditions.push(eq(schema.projectApprovals.status, status))
    }

    const countResult = db
      .select({ count: sql<number>`count(*)` })
      .from(schema.projectApprovals)
      .where(and(...conditions))
      .get()
    const total = countResult?.count ?? 0

    const rows = await db.query.projectApprovals.findMany({
      where: and(...conditions),
      orderBy: [desc(schema.projectApprovals.createdAt)],
      limit,
      offset,
    })

    const items: MutationApprovalItem[] = rows
      .filter((row) => {
        const meta = row.request as unknown as MutationApprovalMetadata
        return meta.approvalType === APPROVAL_TYPE_PROMPT_MUTATION
      })
      .map((row) => ({
        id: row.id,
        status: row.status,
        riskLevel: row.riskLevel,
        metadata: row.request as unknown as MutationApprovalMetadata,
        createdAt: row.createdAt,
        resolvedAt: row.resolvedAt,
        resolvedBy: row.resolvedBy,
        decisionReason: row.decisionReason,
      }))

    return { items, total, page, pageSize }
  }

  /**
   * 创建新的 skill_version 记录 (应用变体)
   *
   * 将变异后的 prompt 写入 agent 关联的 skill 的新版本。
   * 当前简化实现: 直接更新 agent 的 systemPrompt (后续可改为版本化 skill 存储)
   */
  private async createSkillVersion(
    agentId: string,
    newPrompt: string,
    diff: string,
    createdBy: string,
  ): Promise<string> {
    // 写 audit 级别的变更记录
    await db
      .update(schema.agents)
      .set({
        systemPrompt: newPrompt,
      })
      .where(eq(schema.agents.id, agentId))

    // 返回 agentId 作为"版本标识" (后续 phase 可扩展为 skill_versions 表)
    return agentId
  }
}

// ─── Singleton 实例 ────────────────────────────────────────

/** 全局单例 */
export const mutationApprovalService = new MutationApprovalService()

/**
 * PromptMutator — 基于失败分析生成 prompt 变体
 *
 * 职责:
 * 1. 接收 FailureAnalysis 和当前 prompt
 * 2. 根据失败类别选择变异策略
 * 3. 生成改进后的 prompt 变体
 * 4. 计算 unified diff
 * 5. 验证变体合法性
 *
 * POC-2 Phase 2 — 分析层
 */

import type { FailureAnalysis, ErrorCategory } from './failure-analyzer'

// ─── 类型定义 ──────────────────────────────────────────────────

/** 变异策略 */
export type MutationStrategy =
  /** 根据失败类别添加针对性指令 */
  | 'add_instruction'
  /** 简化 prompt (移除低效/冗余指令) */
  | 'simplify_prompt'
  /** 调整语气/长度 */
  | 'adjust_tone'
  /** 组合策略 */
  | 'combined'

/** Prompt 变异结果 */
export interface PromptMutation {
  agentId: string
  oldPrompt: string
  newPrompt: string
  /** Unified diff 格式 */
  diff: string
  strategy: MutationStrategy
  reasoning: string
  /** 策略选择置信度 (0-1) */
  confidence: number
}

/** 变体验证结果 */
export interface ValidationResult {
  valid: boolean
  errors: string[]
}

// ─── 策略选择 ──────────────────────────────────────────────────

/**
 * 根据失败分析选择最合适的变异策略
 */
export function selectStrategy(analysis: FailureAnalysis): {
  strategy: MutationStrategy
  reasoning: string
  confidence: number
} {
  const { primaryIssue, errorPatterns, stats } = analysis

  // 适配器错误 → 添加降级/重试指令
  if (primaryIssue === 'adapter_error') {
    return {
      strategy: 'add_instruction',
      reasoning: `发生 ${errorPatterns.filter((e) => e.category === 'adapter_error').reduce((s, e) => s + e.count, 0)} 次适配器错误, 需添加 API 调用异常处理和降级指令`,
      confidence: 0.85,
    }
  }

  // 工具执行错误 → 添加前置检查指令
  if (primaryIssue === 'tool_exec_error') {
    return {
      strategy: 'add_instruction',
      reasoning: `工具执行错误为主因 (${errorPatterns.filter((e) => e.category === 'tool_exec_error').reduce((s, e) => s + e.count, 0)} 次), 需添加操作前置验证指令`,
      confidence: 0.8,
    }
  }

  // 超时 → 简化 prompt
  if (primaryIssue === 'timeout_error') {
    return {
      strategy: 'simplify_prompt',
      reasoning: '超时错误表明 task 复杂度过高, 需简化 prompt 以降低每步执行时间',
      confidence: 0.75,
    }
  }

  // 内容过滤 → 调整措辞
  if (primaryIssue === 'content_filter') {
    return {
      strategy: 'adjust_tone',
      reasoning: '内容过滤被触发, 需调整 prompt 措辞以确保符合安全策略',
      confidence: 0.7,
    }
  }

  // 错误复杂 → 组合策略
  if (errorPatterns.length >= 2) {
    return {
      strategy: 'combined',
      reasoning: `存在 ${errorPatterns.length} 种错误类型, 需组合多种策略`,
      confidence: 0.65,
    }
  }

  // 兜底: 添加通用指令
  return {
    strategy: 'add_instruction',
    reasoning: `成功率仅 ${stats.successRate}%, 添加通用错误处理和验证指令`,
    confidence: 0.6,
  }
}

// ─── Prompt 变异生成 ───────────────────────────────────────────

/**
 * 根据策略和失败分析生成 prompt 变体
 *
 * 插入指令模板:
 * - add_instruction: 在 prompt 尾部追加针对性指令块
 * - simplify_prompt: 压缩冗余描述, 保留核心指令
 * - adjust_tone: 修改语气相关措辞
 * - combined: 先简化, 后追加组合指令
 */
export function generatePromptVariant(
  currentPrompt: string,
  analysis: FailureAnalysis,
  strategy: MutationStrategy,
): { newPrompt: string; diff: string } {
  let newPrompt: string

  switch (strategy) {
    case 'add_instruction':
      newPrompt = applyAddInstruction(currentPrompt, analysis)
      break
    case 'simplify_prompt':
      newPrompt = applySimplifyPrompt(currentPrompt)
      break
    case 'adjust_tone':
      newPrompt = applyAdjustTone(currentPrompt)
      break
    case 'combined':
      newPrompt = applyCombined(currentPrompt, analysis)
      break
    default:
      newPrompt = applyAddInstruction(currentPrompt, analysis)
  }

  const diff = computeUnifiedDiff(currentPrompt, newPrompt)

  return { newPrompt, diff }
}

// ─── 策略实现 ──────────────────────────────────────────────────

/**
 * add_instruction: 在 prompt 尾部插入针对性指令块
 */
function applyAddInstruction(prompt: string, analysis: FailureAnalysis): string {
  const instructions: string[] = []

  // 根据主要错误类型添加指令
  if (analysis.primaryIssue === 'adapter_error') {
    instructions.push([
      '## Error Handling - API',
      '',
      'When encountering an API error (authentication failure, rate limit, model unavailable):',
      '  1. Wait 2 seconds and retry the request',
      '  2. If retry fails, report the error clearly and suggest an alternative approach',
      '  3. Do not silently drop errors',
    ].join('\n'))
  }

  if (analysis.primaryIssue === 'tool_exec_error') {
    // 从 examples 提取可能的工具名
    const toolHints = analysis.errorPatterns
      .filter((p) => p.category === 'tool_exec_error')
      .flatMap((p) => p.examples)
      .slice(0, 2)
      .map((e) => {
        const match = e.match(/['"]?(\w+)['"]?/)?.[1]
        return match ? `"${match}"` : null
      })
      .filter(Boolean)

    const toolList = toolHints.length > 0 ? ` (如 ${toolHints.join(', ')})` : ''

    instructions.push([
      '## Error Handling - Tool Execution',
      '',
      `Before executing any tool operation${toolList}:`,
      `  1. Verify the target path or resource exists using a read/list command first`,
      `  2. Check permissions before write operations`,
      `  3. If a tool call fails, try an alternative approach or report the constraint`,
    ].join('\n'))
  }

  if (analysis.primaryIssue === 'timeout_error') {
    instructions.push([
      '## Execution Guidance - Performance',
      '',
      'To avoid timeouts:',
      '  1. Break complex tasks into smaller sequential steps',
      '  2. Report intermediate progress after each major step',
      '  3. If an operation takes too long, consider splitting it',
    ].join('\n'))
  }

  if (analysis.primaryIssue === 'content_filter') {
    instructions.push([
      '## Content Safety',
      '',
      'Ensure all outputs comply with content guidelines:',
      '  1. Use neutral and factual language',
      '  2. Avoid speculative or unverified claims',
      '  3. When unsure, state limitations clearly',
    ].join('\n'))
  }

  // 兜底: 如果没有任何错误模式匹配, 添加通用指令
  if (instructions.length === 0) {
    instructions.push([
      '## General Error Handling',
      '',
      'When any operation fails:',
      '  1. Log the error for diagnosis',
      '  2. Attempt recovery once before giving up',
      '  3. Always report the final outcome clearly',
    ].join('\n'))
  }

  const instructionBlock = '\n\n' + instructions.join('\n\n')

  return prompt.trimEnd() + instructionBlock
}

/**
 * simplify_prompt: 简化 prompt
 *
 * 去除冗余的修饰性描述, 压缩过长的说明段落,
 * 保留核心的任务指令和约束条件。
 */
function applySimplifyPrompt(prompt: string): string {
  let result = prompt

  // 压缩连续空行 (保留最多 1 个空行)
  result = result.replace(/\n{3,}/g, '\n\n')

  // 移除冗余的语气修饰词 (非核心指令)
  const fillerPatterns = [
    /please\s+/gi,
    /kindly\s+/gi,
    /feel free to\s+/gi,
    /you should\s+/gi,
  ]
  for (const pattern of fillerPatterns) {
    result = result.replace(pattern, '')
  }

  // 简化段落头部冗余修饰
  result = result.replace(/^(as an (ai )?(assistant|agent),?\s*)/gim, '')

  // 保持 trim
  result = result.trim()

  return result
}

/**
 * adjust_tone: 调整语气/长度
 *
 * 将 prompt 调整为更中性、简洁的风格,
 * 移除情感化表达, 使用明确的指令句式。
 */
function applyAdjustTone(prompt: string): string {
  let result = prompt

  // 压缩多余空行
  result = result.replace(/\n{3,}/g, '\n\n')

  // 替换情感化/主观表达为中性指令
  const toneReplacements: [RegExp, string][] = [
    [/I (think|believe|feel|would like|prefer|want)\s+/gi, ''],
    [/it would be (better|great|helpful) (if|to)\s+/gi, ''],
    [/you (must|have to|need to)\s+/gi, ''],
    [/always\s+/gi, ''],
    [/never\s+/gi, 'do not '],
  ]

  for (const [pattern, replacement] of toneReplacements) {
    result = result.replace(pattern, replacement)
  }

  // 统一指令格式: 使用 "Do X" 而非 "You should do X"
  result = result.replace(/\byou should\b/gi, '')

  result = result.trim()

  return result
}

/**
 * combined: 先简化, 再补充指令
 */
function applyCombined(prompt: string, analysis: FailureAnalysis): string {
  // 先简化
  const simplified = applySimplifyPrompt(prompt)
  // 再补充指令
  const withInstructions = applyAddInstruction(simplified, analysis)

  // 追加一条综合分析说明
  const summaryBlock = [
    '',
    '## Summary - Quality & Reliability',
    '',
    'Prioritize reliability:',
    '  - Validate inputs and preconditions before action',
    '  - Use step-by-step execution for complex tasks',
    '  - Report errors constructively with recovery suggestions',
  ].join('\n')

  return withInstructions.trimEnd() + summaryBlock
}

// ─── Diff 工具 ────────────────────────────────────────────────

/**
 * 计算 unified diff 格式
 *
 * 手写实现, 不依赖外部 diff 库。
 * 基于最长公共子序列 (LCS) 逐行 diff。
 *
 * 输出格式 (类似 `diff -u`):
 *   --- original
 *   +++ modified
 *   @@ -start,count +start,count @@
 *    context
 *   -removed
 *   +added
 */
export function computeUnifiedDiff(original: string, modified: string): string {
  const origLines = original.split('\n')
  const modLines = modified.split('\n')

  // LCS-based diff
  const changes = buildChanges(origLines, modLines)

  if (changes.length === 0) {
    return ''
  }

  const lines: string[] = []
  lines.push('--- original')
  lines.push('+++ modified')

  // 分组输出 hunks
  let i = 0
  while (i < changes.length) {
    const hunkStart = i

    // 计算 hunk 范围
    while (i < changes.length) {
      i++
    }

    const hunkChanges = changes.slice(hunkStart, i)
    const oldStart = hunkChanges[0].oldLine
    const newStart = hunkChanges[0].newLine
    const oldCount = hunkChanges.filter((c) => c.type !== 'add').length
    const newCount = hunkChanges.filter((c) => c.type !== 'del').length

    lines.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`)

    // 向前补 context (最多 3 行)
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

/**
 * 基于 LCS 构建行级变更列表
 */
function buildChanges(origLines: string[], modLines: string[]): DiffChange[] {
  const m = origLines.length
  const n = modLines.length

  // 构建 LCS dp 表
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

  // 回溯构建变更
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

  // 反转 (回溯是从尾到头)
  return temp.reverse()
}

/**
 * 获取 hunk 前的 context 行
 */
function getContextBefore(
  origLines: string[],
  _modLines: string[],
  changes: DiffChange[],
): string[] {
  const MAX_CONTEXT = 3
  const firstChange = changes[0]

  // 如果是文件开头, 不需要 context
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

// ─── 验证 ──────────────────────────────────────────────────────

/**
 * 验证 prompt 变体的合法性
 *
 * 检查项:
 * - 变体不为空
 * - 变体与原始不同
 * - 变体长度不超过原始的 120%
 * - 无截断/占位符错误
 */
export function validateProposal(
  original: string,
  proposed: string,
  strategy: MutationStrategy,
): ValidationResult {
  const errors: string[] = []

  if (!proposed || proposed.trim().length === 0) {
    errors.push('变体 prompt 为空')
  }

  if (proposed === original) {
    errors.push('变体与原始 prompt 完全相同, 未发生有效变异')
  }

  // 检查长度膨胀 (max 120%)
  const maxLength = Math.ceil(original.length * 1.2)
  if (proposed.length > maxLength && strategy === 'add_instruction') {
    errors.push(`变体长度 (${proposed.length}) 超过原始长度 (${original.length}) 的 120% (${maxLength})`)
  }

  // 检查截断标记
  const truncationMarkers = ['[truncated]', '[...]', '...', '未完待续']
  for (const marker of truncationMarkers) {
    if (proposed.endsWith(marker)) {
      errors.push(`变体可能被截断: 末尾包含 "${marker}"`)
    }
  }

  // 检查占位符残留
  const placeholderPatterns = [
    /\[.*?\]/g,          // [xxx]
    /\{.*?\}/g,          // {xxx}
    /<.*?>/g,             // <xxx>
  ]
  for (const pattern of placeholderPatterns) {
    const matches = proposed.match(pattern)
    if (matches) {
      // 允许常见的占位符: [file_path], [error_message]
      for (const match of matches) {
        const content = match.slice(1, -1)
        // 如果占位符内容是中文或常见英文词, 可能是合法的
        if (!/^[a-zA-Z_]+$/.test(content) && !/^[\u4e00-\u9fff]+$/.test(content)) {
          errors.push(`发现可疑占位符: ${match}`)
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

// ─── PromptMutator ─────────────────────────────────────────────

export class PromptMutator {
  /**
   * 生成 prompt 变体
   *
   * @param agentId - Agent ID
   * @param currentPrompt - 当前 system prompt
   * @param analysis - FailureAnalyzer 的分析结果
   * @returns PromptMutation 包含原 prompt, 新 prompt, diff, 策略选择
   */
  async mutate(
    agentId: string,
    currentPrompt: string,
    analysis: FailureAnalysis,
  ): Promise<PromptMutation> {
    // 1. 选择策略
    const { strategy, reasoning, confidence } = selectStrategy(analysis)

    // 2. 生成变体
    const { newPrompt, diff } = generatePromptVariant(currentPrompt, analysis, strategy)

    // 3. 验证
    const validation = validateProposal(currentPrompt, newPrompt, strategy)
    if (!validation.valid) {
      // 如果验证失败, 仍返回结果但附上验证错误作为 reasoning 补充
      return {
        agentId,
        oldPrompt: currentPrompt,
        newPrompt,
        diff,
        strategy,
        reasoning: `${reasoning}\n⚠️ 验证警告: ${validation.errors.join('; ')}`,
        confidence: Math.max(0, confidence - 0.2),
      }
    }

    return {
      agentId,
      oldPrompt: currentPrompt,
      newPrompt,
      diff,
      strategy,
      reasoning,
      confidence,
    }
  }
}

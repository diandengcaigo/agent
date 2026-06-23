import type { StreamEvent } from '@/shared/types'
import { newMessageId, newToolCallId } from '@/server/ids'
import { toolRegistry } from '@/server/tools/registry'
import type { ToolContext } from '@/server/tools/types'
import { db, schema } from '@/db/client'
import { eq } from 'drizzle-orm'

import type { AdapterInput, AgentPlatformAdapter } from './types'

function hasArtifactId(
  value: unknown,
): value is { artifactId: string } {
  return typeof value === 'object' && value !== null && 'artifactId' in value && typeof (value as { artifactId: unknown }).artifactId === 'string'
}

/**
 * MockAdapter — 不调用任何真实 LLM，按预设脚本吐流式事件。
 *
 * 用途：
 *   1. 开发期不烧 token
 *   2. 端到端骨架验证（SSE / store / UI 渲染）
 *   3. 演示环境备份
 *
 * 行为：
 *   - 根据 prompt 关键词选择不同响应脚本（让 demo 看起来"智能"）
 *   - 字符级流式（每 ~15ms 一个 chunk），还原真实体感
 *   - 支持 AbortSignal
 */
export class MockAdapter implements AgentPlatformAdapter {
  readonly name = 'mock' as const

  async *stream(input: AdapterInput, signal: AbortSignal): AsyncIterable<StreamEvent> {
    const script = pickScript(input.prompt)

    const messageId = newMessageId()
    yield {
      type: 'message.start',
      conversationId: input.conversationId,
      timestamp: Date.now(),
      messageId,
      agentId: input.agentId,
      runId: input.runId,
    }

    let partIndex = -1

    for (const step of script) {
      if (signal.aborted) break

      partIndex++

      if (step.kind === 'text') {
        yield {
          type: 'part.start',
          conversationId: input.conversationId,
          timestamp: Date.now(),
          messageId,
          partIndex,
          part: { type: 'text', content: '' },
        }

        for (const chunk of chunkText(step.content, 4)) {
          if (signal.aborted) break
          await sleep(20)
          yield {
            type: 'part.delta',
            conversationId: input.conversationId,
            timestamp: Date.now(),
            messageId,
            partIndex,
            delta: { type: 'text.append', text: chunk },
          }
        }

        yield {
          type: 'part.end',
          conversationId: input.conversationId,
          timestamp: Date.now(),
          messageId,
          partIndex,
        }
      } else if (step.kind === 'thinking') {
        yield {
          type: 'part.start',
          conversationId: input.conversationId,
          timestamp: Date.now(),
          messageId,
          partIndex,
          part: { type: 'thinking', content: '' },
        }
        for (const chunk of chunkText(step.content, 8)) {
          if (signal.aborted) break
          await sleep(15)
          yield {
            type: 'part.delta',
            conversationId: input.conversationId,
            timestamp: Date.now(),
            messageId,
            partIndex,
            delta: { type: 'thinking.append', text: chunk },
          }
        }
        yield {
          type: 'part.end',
          conversationId: input.conversationId,
          timestamp: Date.now(),
          messageId,
          partIndex,
        }
      } else if (step.kind === 'code') {
        yield {
          type: 'part.start',
          conversationId: input.conversationId,
          timestamp: Date.now(),
          messageId,
          partIndex,
          part: { type: 'code', language: step.language, content: '' },
        }
        for (const chunk of chunkText(step.content, 8)) {
          if (signal.aborted) break
          await sleep(15)
          yield {
            type: 'part.delta',
            conversationId: input.conversationId,
            timestamp: Date.now(),
            messageId,
            partIndex,
            delta: { type: 'code.append', text: chunk },
          }
        }
        yield {
          type: 'part.end',
          conversationId: input.conversationId,
          timestamp: Date.now(),
          messageId,
          partIndex,
        }
      } else if (step.kind === 'tool') {
        const callId = newToolCallId()
        yield {
          type: 'tool.call',
          conversationId: input.conversationId,
          timestamp: Date.now(),
          messageId,
          callId,
          toolName: step.toolName,
          args: step.args,
        }
        await sleep(300)

        // 对 write_artifact / deploy_artifact 真实执行工具，以便产物落 DB 并发布 artifact.create / deploy.status
        let toolResult: unknown = step.result ?? { ok: true }
        if (step.toolName === 'write_artifact' || step.toolName === 'deploy_artifact') {
          const toolCtx: ToolContext = {
            conversationId: input.conversationId,
            workspacePath: input.workspacePath,
            agentId: input.agentId,
            runId: input.runId,
            abortSignal: signal,
          }
          const executed = await toolRegistry.execute(step.toolName, step.args, toolCtx)
          if (executed.ok) {
            toolResult = executed.value ?? { ok: true }
          } else {
            toolResult = { ok: false, error: executed.error }
          }
        }

        yield {
          type: 'tool.result',
          conversationId: input.conversationId,
          timestamp: Date.now(),
          messageId,
          callId,
          result: toolResult,
          isError: false,
        }

        // write_artifact 成功后发布 artifact.create 事件
        if (step.toolName === 'write_artifact' && hasArtifactId(toolResult)) {
          const artifact = await db.query.artifacts.findFirst({
            where: eq(schema.artifacts.id, toolResult.artifactId),
          })
          if (artifact) {
            yield {
              type: 'artifact.create',
              conversationId: input.conversationId,
              timestamp: Date.now(),
              artifact: {
                id: artifact.id,
                conversationId: artifact.conversationId,
                type: artifact.type,
                title: artifact.title,
                content: artifact.content,
                version: artifact.version,
                parentArtifactId: artifact.parentArtifactId ?? undefined,
                createdByAgentId: artifact.createdByAgentId,
                createdAt: artifact.createdAt,
              },
            } as StreamEvent
          }
        }

        // deploy_artifact 成功后发布 deploy.status 事件
        if (step.toolName === 'deploy_artifact' && typeof toolResult === 'object' && toolResult !== null && 'status' in toolResult) {
          yield {
            type: 'deploy.status',
            conversationId: input.conversationId,
            timestamp: Date.now(),
            messageId,
            deployment: toolResult as import('@/shared/types').DeployStatusRecord,
          } as StreamEvent
        }
      }
    }

    yield {
      type: 'message.end',
      conversationId: input.conversationId,
      timestamp: Date.now(),
      messageId,
    }
  }
}

// ─── 脚本类型 ─────────────────────────────────────────────
type ScriptStep =
  | { kind: 'text'; content: string }
  | { kind: 'thinking'; content: string }
  | { kind: 'code'; language: string; content: string }
  | { kind: 'tool'; toolName: string; args: unknown; result?: unknown }

// ─── 内置脚本 ─────────────────────────────────────────────
const GREETING_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: '用户在问候，我应该礼貌回应并介绍自己。' },
  {
    kind: 'text',
    content:
      '你好！我是 Mock Agent，目前用于验证 AgentHub 的端到端骨架。我会按预设脚本流式回复，不消耗任何 LLM token。\n\n你可以试试输入「写代码」或「执行任务」看其他场景。',
  },
]

const CODE_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: '用户希望看到代码示例，我演示一段 React 组件代码。' },
  { kind: 'text', content: '好的，这是一个简单的 React 计数器组件：' },
  {
    kind: 'code',
    language: 'tsx',
    content: `import { useState } from 'react'

export function Counter() {
  const [count, setCount] = useState(0)
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => setCount(c => c - 1)}>-</button>
      <span>{count}</span>
      <button onClick={() => setCount(c => c + 1)}>+</button>
    </div>
  )
}`,
  },
  { kind: 'text', content: '这是最朴素的实现。需要扩展可以告诉我（持久化、键盘快捷键等）。' },
]

const TOOL_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: '我需要演示工具调用流程。' },
  { kind: 'text', content: '我先调用工具收集信息：' },
  {
    kind: 'tool',
    toolName: 'read_artifact',
    args: { artifactId: 'art_demo' },
    result: { title: '示例产物', size: 1024 },
  },
  { kind: 'text', content: '已读取产物信息。这只是脚本演示，真实工具会在后续 milestone 接入。' },
]

const DEFAULT_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: '收到了用户消息，按通用模板回应。' },
  {
    kind: 'text',
    content:
      '我收到了你的消息。这是 MockAdapter 的默认响应，用于验证消息流式渲染、part 切换、tool 调用等链路。\n\n试试输入 "你好"、"写代码"、"执行任务" 触发不同脚本。',
  },
]

function pickScript(prompt: string): ScriptStep[] {
  const p = prompt.toLowerCase()
  if (/e2e_replan_complete/i.test(prompt)) return E2E_REPLAN_COMPLETE_SCRIPT
  if (/e2e_redispatch_complete/i.test(prompt)) return E2E_REDISPATCH_COMPLETE_SCRIPT
  if (/<previous_round_results>/i.test(prompt) && /e2e_missing_capability_replan_plan/i.test(prompt)) {
    return e2eMissingCapabilityReplanScript()
  }
  if (/<previous_round_results>/i.test(prompt) && /e2e_missing_tool_redispatch_plan/i.test(prompt)) {
    return e2eMissingToolRedispatchScript()
  }
  if (/e2e_source_missing_capability_blocker/i.test(prompt)) return E2E_SOURCE_MISSING_CAPABILITY_BLOCKER_SCRIPT
  if (/e2e_source_missing_tool_blocker/i.test(prompt)) return E2E_SOURCE_MISSING_TOOL_BLOCKER_SCRIPT
  if (/e2e_source_unrecoverable_blocker/i.test(prompt)) return E2E_SOURCE_UNRECOVERABLE_BLOCKER_SCRIPT
  if (/e2e_source_user_input_blocker/i.test(prompt)) return E2E_SOURCE_USER_INPUT_BLOCKER_SCRIPT
  if (/e2e_source_auto_handoff/i.test(prompt)) return E2E_SOURCE_AUTO_HANDOFF_SCRIPT
  if (/e2e_source_handoff/i.test(prompt)) return E2E_SOURCE_HANDOFF_SCRIPT
  if (/e2e_target_complete/i.test(prompt)) return E2E_TARGET_COMPLETE_SCRIPT
  if (/e2e_missing_tool_redispatch_plan/i.test(prompt)) return e2eMissingToolInitialPlanScript()
  if (/e2e_missing_capability_replan_plan/i.test(prompt)) return e2eMissingCapabilityInitialPlanScript()
  if (/e2e_unrecoverable_blocker_plan/i.test(prompt)) return e2eUnrecoverableBlockerPlanScript()
  if (/e2e_user_input_blocker_plan/i.test(prompt)) return e2eUserInputBlockerPlanScript()
  if (/e2e_auto_handoff_plan/i.test(prompt)) return e2eAutoHandoffPlanScript()
  if (/e2e_mock_artifact_complete/i.test(prompt)) return E2E_MOCK_ARTIFACT_COMPLETE_SCRIPT
  if (/e2e_artifact_maker_complete/i.test(prompt)) return E2E_ARTIFACT_MAKER_COMPLETE_SCRIPT
  if (/e2e_artifact_make/i.test(prompt)) return E2E_ARTIFACT_MAKE_SCRIPT
  if (/e2e_group_dispatch_plan/i.test(prompt)) return e2eGroupDispatchPlanScript()
  if (/e2e_handoff_plan/i.test(prompt)) return e2eHandoffPlanScript()
  if (/(你好|hello|hi|您好)/.test(p)) return GREETING_SCRIPT
  if (/(写代码|代码|code|component|组件)/.test(p)) return CODE_SCRIPT
  if (/(执行|工具|tool|run|跑)/.test(p)) return TOOL_SCRIPT
  return DEFAULT_SCRIPT
}

function e2eHandoffPlanScript(): ScriptStep[] {
  return [
    { kind: 'thinking', content: 'E2E handoff validation: create one source task that must hand off to target.' },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'Deterministic E2E handoff validation uses a source agent and a target agent.',
        tasks: [
          {
            id: 't1',
            agentId: 'ag_e2e_source',
            task: 'E2E_SOURCE_HANDOFF: request a native handoff to @E2E Target for the remaining validation work.',
            taskKind: 'analysis',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 1 } },
    },
    { kind: 'text', content: '已生成 E2E handoff 验证计划，等待用户确认执行。' },
  ]
}

function e2eAutoHandoffPlanScript(): ScriptStep[] {
  return [
    { kind: 'thinking', content: 'E2E auto handoff validation: create one low-risk source handoff task.' },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'Deterministic E2E auto handoff validation uses a low-risk read-only handoff.',
        tasks: [
          {
            id: 't1',
            agentId: 'ag_e2e_source',
            task: 'E2E_SOURCE_AUTO_HANDOFF: request a low-risk native handoff to @E2E Target.',
            taskKind: 'analysis',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 1 } },
    },
    { kind: 'text', content: '已生成 E2E auto handoff 验证计划，等待用户确认执行。' },
  ]
}

function e2eUserInputBlockerPlanScript(): ScriptStep[] {
  return [
    { kind: 'thinking', content: 'E2E blocker validation: create one task that reports user_input blocked.' },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'Deterministic E2E blocker validation uses a child task that reports user input blocked.',
        tasks: [
          {
            id: 't1',
            agentId: 'ag_e2e_source',
            task: 'E2E_SOURCE_USER_INPUT_BLOCKER: report a user input blocker for validation.',
            taskKind: 'analysis',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 1 } },
    },
    { kind: 'text', content: '已生成 E2E user-input blocker 验证计划，等待用户确认执行。' },
  ]
}

function e2eUnrecoverableBlockerPlanScript(): ScriptStep[] {
  return [
    { kind: 'thinking', content: 'E2E blocker validation: create one task that reports unrecoverable blocked.' },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'Deterministic E2E blocker validation uses a child task that reports unrecoverable blocked.',
        tasks: [
          {
            id: 't1',
            agentId: 'ag_e2e_source',
            task: 'E2E_SOURCE_UNRECOVERABLE_BLOCKER: report an unrecoverable blocker for validation.',
            taskKind: 'analysis',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 1 } },
    },
    { kind: 'text', content: '已生成 E2E unrecoverable blocker 验证计划，等待用户确认执行。' },
  ]
}

function e2eMissingCapabilityInitialPlanScript(): ScriptStep[] {
  return [
    { kind: 'thinking', content: 'E2E missing capability validation: first task must report missing capability.' },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'First round intentionally assigns work to an agent that reports missing capability.',
        tasks: [
          {
            id: 't1',
            agentId: 'ag_e2e_source',
            task: 'E2E_SOURCE_MISSING_CAPABILITY_BLOCKER: report missing handoff_target capability.',
            taskKind: 'analysis',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 1 } },
    },
    { kind: 'text', content: '已生成 E2E missing capability 首轮计划，等待用户确认执行。' },
  ]
}

function e2eMissingCapabilityReplanScript(): ScriptStep[] {
  return [
    { kind: 'thinking', content: 'Previous round failed with missing capability; replan to a capable target agent.' },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'Replan after missing capability by assigning the remediation task to E2E Target.',
        tasks: [
          {
            id: 't1_replan',
            agentId: 'ag_e2e_target',
            task: 'E2E_REPLAN_COMPLETE: complete the missing-capability replanned remediation task.',
            taskKind: 'analysis',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 1 } },
    },
    { kind: 'text', content: '已根据 missing_capability 生成补救 replan，等待用户确认执行。' },
  ]
}

function e2eMissingToolInitialPlanScript(): ScriptStep[] {
  return [
    { kind: 'thinking', content: 'E2E missing tool validation: first task must report missing tool.' },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'First round intentionally assigns work to an agent that reports missing tool.',
        tasks: [
          {
            id: 't1',
            agentId: 'ag_e2e_source',
            task: 'E2E_SOURCE_MISSING_TOOL_BLOCKER: report missing fs_read tool for validation.',
            taskKind: 'analysis',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 1 } },
    },
    { kind: 'text', content: '已生成 E2E missing tool 首轮计划，等待用户确认执行。' },
  ]
}

function e2eMissingToolRedispatchScript(): ScriptStep[] {
  return [
    { kind: 'thinking', content: 'Previous round failed with missing tool; redispatch to a replacement target agent.' },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'Redispatch after missing tool by assigning a replacement task to E2E Target.',
        tasks: [
          {
            id: 't1_redispatch',
            agentId: 'ag_e2e_target',
            task: 'E2E_REDISPATCH_COMPLETE: complete the missing-tool redispatched remediation task.',
            taskKind: 'analysis',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 1 } },
    },
    { kind: 'text', content: '已根据 missing_tool 生成 redispatch 补救计划，等待用户确认执行。' },
  ]
}

const E2E_SOURCE_HANDOFF_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E source task should hand off remaining work to the target agent.' },
  {
    kind: 'tool',
    toolName: 'report_task_status',
    args: {
      type: 'handoff_requested',
      summary: 'Source prepared handoff package for @E2E Target',
      completed: ['Source validated the handoff package shape'],
      pending: ['E2E_TARGET_COMPLETE: target must complete the downstream task'],
      handoff: {
        suggestedToAgentId: 'ag_e2e_target',
        suggestedToAgentMention: '@E2E Target',
        objective: 'Complete the downstream E2E handoff validation task',
        summary: 'Handoff to @E2E Target for downstream completion',
        reason: 'Source agent reached its boundary and target owns the completion check',
        completed: ['Source validated the handoff package shape'],
        pending: ['E2E_TARGET_COMPLETE: target must complete the downstream task'],
        acceptanceCriteria: ['E2E handoff target complete'],
        requestedActions: ['review_ui'],
        agentSuggestedRisk: 'medium',
      },
    },
    result: {
      type: 'handoff_requested',
      summary: 'Source prepared handoff package for @E2E Target',
      completed: ['Source validated the handoff package shape'],
      pending: ['E2E_TARGET_COMPLETE: target must complete the downstream task'],
      handoff: {
        suggestedToAgentId: 'ag_e2e_target',
        suggestedToAgentMention: '@E2E Target',
        objective: 'Complete the downstream E2E handoff validation task',
        summary: 'Handoff to @E2E Target for downstream completion',
        reason: 'Source agent reached its boundary and target owns the completion check',
        completed: ['Source validated the handoff package shape'],
        pending: ['E2E_TARGET_COMPLETE: target must complete the downstream task'],
        acceptanceCriteria: ['E2E handoff target complete'],
        requestedActions: ['review_ui'],
        agentSuggestedRisk: 'medium',
      },
    },
  },
  { kind: 'text', content: '已提交交接请求，等待确认。' },
]

const E2E_SOURCE_AUTO_HANDOFF_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E source task should request a low-risk handoff that policy can auto-approve.' },
  {
    kind: 'tool',
    toolName: 'report_task_status',
    args: {
      type: 'handoff_requested',
      summary: 'Source prepared low-risk handoff package for @E2E Target',
      completed: ['Source validated the low-risk handoff package shape'],
      pending: ['E2E_TARGET_COMPLETE: target must complete the auto-dispatched downstream task'],
      handoff: {
        suggestedToAgentId: 'ag_e2e_target',
        suggestedToAgentMention: '@E2E Target',
        objective: 'Complete the downstream E2E auto handoff validation task',
        summary: 'Low-risk handoff to @E2E Target for automatic downstream completion',
        reason: 'Source agent reached a read-only boundary and target owns the completion check',
        completed: ['Source validated the low-risk handoff package shape'],
        pending: ['E2E_TARGET_COMPLETE: target must complete the auto-dispatched downstream task'],
        acceptanceCriteria: ['E2E handoff target complete'],
        relevantFiles: ['README.md'],
        requestedTools: ['fs_read'],
        requestedPermissions: ['workspace_read'],
        agentSuggestedRisk: 'low',
      },
    },
    result: {
      type: 'handoff_requested',
      summary: 'Source prepared low-risk handoff package for @E2E Target',
      completed: ['Source validated the low-risk handoff package shape'],
      pending: ['E2E_TARGET_COMPLETE: target must complete the auto-dispatched downstream task'],
      handoff: {
        suggestedToAgentId: 'ag_e2e_target',
        suggestedToAgentMention: '@E2E Target',
        objective: 'Complete the downstream E2E auto handoff validation task',
        summary: 'Low-risk handoff to @E2E Target for automatic downstream completion',
        reason: 'Source agent reached a read-only boundary and target owns the completion check',
        completed: ['Source validated the low-risk handoff package shape'],
        pending: ['E2E_TARGET_COMPLETE: target must complete the auto-dispatched downstream task'],
        acceptanceCriteria: ['E2E handoff target complete'],
        relevantFiles: ['README.md'],
        requestedTools: ['fs_read'],
        requestedPermissions: ['workspace_read'],
        agentSuggestedRisk: 'low',
      },
    },
  },
  { kind: 'text', content: '已提交低风险交接请求，策略可自动派发。' },
]

const E2E_SOURCE_USER_INPUT_BLOCKER_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E source task should report a user-input blocker.' },
  {
    kind: 'tool',
    toolName: 'report_task_status',
    args: {
      type: 'blocked',
      blockerType: 'user_input',
      summary: 'Need product owner to choose the rollout region',
      blockers: ['Choose US or EU rollout region'],
      completed: ['Validated the available rollout options'],
      pending: ['Continue after rollout region is selected'],
    },
    result: {
      type: 'blocked',
      blockerType: 'user_input',
      summary: 'Need product owner to choose the rollout region',
      blockers: ['Choose US or EU rollout region'],
      completed: ['Validated the available rollout options'],
      pending: ['Continue after rollout region is selected'],
    },
  },
  { kind: 'text', content: '已上报 user_input blocker，等待用户输入。' },
]

const E2E_SOURCE_UNRECOVERABLE_BLOCKER_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E source task should report an unrecoverable blocker.' },
  {
    kind: 'tool',
    toolName: 'report_task_status',
    args: {
      type: 'blocked',
      blockerType: 'unrecoverable',
      summary: 'Cannot continue because the required fixture is corrupted',
      blockers: ['Required E2E fixture is corrupted'],
      completed: ['Detected the corrupted fixture'],
      pending: ['Stop the task and mark it failed'],
    },
    result: {
      type: 'blocked',
      blockerType: 'unrecoverable',
      summary: 'Cannot continue because the required fixture is corrupted',
      blockers: ['Required E2E fixture is corrupted'],
      completed: ['Detected the corrupted fixture'],
      pending: ['Stop the task and mark it failed'],
    },
  },
  { kind: 'text', content: '已上报 unrecoverable blocker，任务应失败。' },
]

const E2E_SOURCE_MISSING_CAPABILITY_BLOCKER_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E source task should report missing capability.' },
  {
    kind: 'tool',
    toolName: 'report_task_status',
    args: {
      type: 'blocked',
      blockerType: 'missing_capability',
      summary: 'Need an agent with handoff_target capability',
      blockers: ['Current agent lacks handoff_target capability'],
      completed: ['Identified required capability'],
      pending: ['Replan to a capable agent'],
    },
    result: {
      type: 'blocked',
      blockerType: 'missing_capability',
      summary: 'Need an agent with handoff_target capability',
      blockers: ['Current agent lacks handoff_target capability'],
      completed: ['Identified required capability'],
      pending: ['Replan to a capable agent'],
    },
  },
  { kind: 'text', content: '已上报 missing_capability blocker，Orchestrator 应进入 replan。' },
]

const E2E_SOURCE_MISSING_TOOL_BLOCKER_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E source task should report missing tool.' },
  {
    kind: 'tool',
    toolName: 'report_task_status',
    args: {
      type: 'blocked',
      blockerType: 'missing_tool',
      summary: 'Need fs_read tool to inspect the required file',
      blockers: ['Current agent lacks fs_read tool'],
      completed: ['Identified missing tool'],
      pending: ['Redispatch to an agent with the required tool'],
    },
    result: {
      type: 'blocked',
      blockerType: 'missing_tool',
      summary: 'Need fs_read tool to inspect the required file',
      blockers: ['Current agent lacks fs_read tool'],
      completed: ['Identified missing tool'],
      pending: ['Redispatch to an agent with the required tool'],
    },
  },
  { kind: 'text', content: '已上报 missing_tool blocker，Orchestrator 应进入 redispatch。' },
]

const E2E_REPLAN_COMPLETE_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E target received replanned remediation task and should complete it.' },
  {
    kind: 'tool',
    toolName: 'report_task_result',
    args: {
      status: 'complete',
      summary: 'E2E missing capability replan completed',
    },
    result: {
      status: 'complete',
      summary: 'E2E missing capability replan completed',
    },
  },
  { kind: 'text', content: 'E2E missing capability replan completed.' },
]

const E2E_REDISPATCH_COMPLETE_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E target received redispatched remediation task and should complete it.' },
  {
    kind: 'tool',
    toolName: 'report_task_result',
    args: {
      status: 'complete',
      summary: 'E2E missing tool redispatch completed',
    },
    result: {
      status: 'complete',
      summary: 'E2E missing tool redispatch completed',
    },
  },
  { kind: 'text', content: 'E2E missing tool redispatch completed.' },
]

const E2E_TARGET_COMPLETE_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E target received the approved handoff and should submit final result.' },
  {
    kind: 'tool',
    toolName: 'report_task_result',
    args: {
      status: 'complete',
      summary: 'E2E target completed approved handoff',
      acceptanceResults: [
        {
          criterion: 'E2E handoff target complete',
          passed: true,
          evidence: 'Mock target received approved handoff task and reported completion',
        },
      ],
    },
    result: {
      status: 'complete',
      summary: 'E2E target completed approved handoff',
      acceptanceResults: [
        {
          criterion: 'E2E handoff target complete',
          passed: true,
          evidence: 'Mock target received approved handoff task and reported completion',
        },
      ],
    },
  },
  { kind: 'text', content: 'E2E target completed approved handoff.' },
]

// ─── E2E 产物测试脚本 ──────────────────────────────────────

const E2E_ARTIFACT_MAKE_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: '用户要求创建产物。先写一个 document 类型的 artifact，再部署预览。' },
  {
    kind: 'tool',
    toolName: 'write_artifact',
    args: {
      type: 'document',
      title: 'E2E 测试文档',
      content: {
        format: 'markdown',
        content: '# E2E 产物测试\n\n这是一个由 E2E 测试自动生成的产物文档。\n\n## 验证项\n\n- [x] write_artifact 调用成功\n- [x] artifact.create 事件发布\n- [x] 前端渲染产物卡片\n',
      },
    },
  },
  { kind: 'text', content: '已创建测试文档产物，你可以在聊天面板中看到产物卡片。' },
]

const E2E_MOCK_ARTIFACT_COMPLETE_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E Mock agent 收到群聊派发任务，需要产出 document 产物并提交完成。' },
  {
    kind: 'tool',
    toolName: 'write_artifact',
    args: {
      type: 'document',
      title: 'E2E Mock 分析报告',
      content: {
        format: 'markdown',
        content: '# E2E Mock 分析报告\n\n## 摘要\n\nMock agent 在群聊派发中完成了指定的分析任务。\n\n## 结论\n\n一切正常。\n',
      },
    },
  },
  {
    kind: 'tool',
    toolName: 'report_task_result',
    args: {
      status: 'complete',
      summary: 'E2E Mock agent completed artifact task',
    },
    result: {
      status: 'complete',
      summary: 'E2E Mock agent completed artifact task',
    },
  },
  { kind: 'text', content: 'E2E Mock 已完成分析报告产物并提交任务结果。' },
]

const E2E_ARTIFACT_MAKER_COMPLETE_SCRIPT: ScriptStep[] = [
  { kind: 'thinking', content: 'E2E Artifact Maker 收到群聊派发任务，产出 web_app 产物并部署预览。' },
  {
    kind: 'tool',
    toolName: 'write_artifact',
    args: {
      type: 'web_app',
      title: 'E2E 演示网页',
      content: {
        files: {
          'index.html': '<!doctype html><html><head><meta charset="UTF-8"><title>E2E Demo</title><style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f0f4f8}.card{background:#fff;padding:2rem;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.1)}h1{color:#1a3c6e}</style></head><body><div class="card"><h1>E2E 产物预览测试</h1><p>此页面由 Artifact Maker agent 自动生成。</p></div></body></html>',
        },
        entry: 'index.html',
      },
    },
  },
  {
    kind: 'tool',
    toolName: 'report_task_result',
    args: {
      status: 'complete',
      summary: 'E2E Artifact Maker completed web app artifact and deploy',
    },
    result: {
      status: 'complete',
      summary: 'E2E Artifact Maker completed web app artifact and deploy',
    },
  },
  { kind: 'text', content: 'E2E Artifact Maker 已完成 web_app 产物并提交任务结果。' },
]

function e2eGroupDispatchPlanScript(): ScriptStep[] {
  return [
    {
      kind: 'thinking',
      content: 'E2E group dispatch validation: create two parallel tasks for different agents producing artifacts.',
    },
    {
      kind: 'tool',
      toolName: 'plan_tasks',
      args: {
        reasoning: 'Deterministic E2E group dispatch uses two agents: E2E Mock for document artifact, E2E Artifact Maker for web app artifact.',
        tasks: [
          {
            id: 't_mock',
            agentId: 'ag_e2e_mock',
            task: 'E2E_MOCK_ARTIFACT_COMPLETE: produce a document artifact and report task result.',
            taskKind: 'analysis',
          },
          {
            id: 't_artifact',
            agentId: 'ag_e2e_artifact_maker',
            task: 'E2E_ARTIFACT_MAKER_COMPLETE: produce a web_app artifact and report task result.',
            taskKind: 'implementation',
          },
        ],
      },
      result: { ok: true, value: { acknowledged: true, taskCount: 2 } },
    },
    { kind: 'text', content: '已生成 E2E group dispatch 产物验证计划，包含两个并行任务，等待用户确认执行。' },
  ]
}

function chunkText(text: string, size: number): string[] {
  const chunks: string[] = []
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size))
  }
  return chunks
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

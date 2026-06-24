import { beforeEach, describe, expect, it } from 'vitest'

import type { MessageRow } from '@/db/schema'
import type { DispatchPlanItem, PendingHandoff, PendingMcpToolApproval, TaskEvent } from '@/shared/types'

import { selectDispatchForMessage, useAppStore } from './app-store'

const PLAN: DispatchPlanItem[] = [
  {
    id: 'task_frontend',
    agentId: 'ag_frontend',
    task: '实现页面调整',
  },
]

function resetStore(): void {
  useAppStore.setState({
    conversations: {},
    agents: {},
    messages: {},
    artifacts: {},
    messageIdsByConv: {},
    runsByConv: {},
    dispatchesByRunId: {},
    activeConversationId: null,
    previewArtifactId: null,
    fileExplorerOpen: false,
    openFilesByConv: {},
    activeTabByConv: {},
    replyTargetByConv: {},
    pendingQuoteForInput: null,
    pendingAttachmentsByConv: {},
    pendingWritesByConv: {},
    pendingBashCommandsByConv: {},
    pendingMcpToolApprovalsByConv: {},
    pendingQuestionsByConv: {},
    pendingHandoffs: {},
    pendingHandoffIdsByConv: {},
    taskEvents: {},
    taskEventIdsByConversation: {},
    unreadByConv: {},
    mobileSidebarOpen: false,
    highlightedMessageId: null,
    streamConnected: false,
  })
}

function agentMessage(id: string, runId: string, createdAt: number): MessageRow {
  return {
    id,
    conversationId: 'conv_1',
    role: 'agent',
    agentId: 'ag_orchestrator',
    parts: [],
    status: 'complete',
    parentMessageId: null,
    mentionedAgentIds: [],
    runId,
    usage: null,
    createdAt,
  }
}

describe('app-store dispatch plan binding', () => {
  beforeEach(() => {
    resetStore()
  })

  it('does not return the same dispatch for every message in the run', () => {
    useAppStore.setState({
      messages: {
        msg_plan: agentMessage('msg_plan', 'run_orch', 1),
        msg_extra: agentMessage('msg_extra', 'run_orch', 2),
      },
      dispatchesByRunId: {
        run_orch: {
          runId: 'run_orch',
          messageId: 'msg_plan',
          plan: PLAN,
          taskStatus: { task_frontend: 'pending' },
          childRunIds: {},
          reviewStatus: 'pending',
          pendingPlanId: 'pdp_1',
        },
      },
    })

    const state = useAppStore.getState()
    expect(selectDispatchForMessage(state, 'msg_plan')?.runId).toBe('run_orch')
    expect(selectDispatchForMessage(state, 'msg_extra')).toBeNull()
  })

  it('attaches a pending dispatch to the next message for that run', () => {
    useAppStore.getState().applyEvent({
      type: 'dispatch.plan.pending',
      conversationId: 'conv_1',
      timestamp: 1,
      pendingPlan: {
        id: 'pdp_1',
        conversationId: 'conv_1',
        agentId: 'ag_orchestrator',
        runId: 'run_orch',
        plan: PLAN,
        createdAt: 1,
      },
    })

    expect(useAppStore.getState().dispatchesByRunId.run_orch?.messageId).toBe('')

    useAppStore.getState().applyEvent({
      type: 'message.start',
      conversationId: 'conv_1',
      timestamp: 2,
      messageId: 'msg_plan',
      agentId: 'ag_orchestrator',
      runId: 'run_orch',
    })

    const state = useAppStore.getState()
    expect(state.dispatchesByRunId.run_orch?.messageId).toBe('msg_plan')
    expect(selectDispatchForMessage(state, 'msg_plan')?.pendingPlanId).toBe('pdp_1')
  })
})

describe('app-store native handoff events', () => {
  beforeEach(() => {
    resetStore()
  })

  it('stores pending handoff events', () => {
    const pending: PendingHandoff = {
      id: 'phf_1',
      conversationId: 'conv_1',
      parentRunId: 'run_1',
      sourceTaskId: 't1',
      fromAgentId: 'ag_frontend',
      suggestedToAgentId: 'ag_reviewer',
      resolvedToAgentId: null,
      originalRequest: {
        id: 'hr_1',
        sourceTaskId: 't1',
        parentRunId: 'run_1',
        fromAgentId: 'ag_frontend',
        suggestedToAgentId: 'ag_reviewer',
        objective: 'Review',
        summary: 'Ready',
        reason: 'Implementation done',
        completed: ['Implemented'],
        pending: ['Review'],
        acceptanceCriteria: ['No blockers'],
        relevantFiles: [],
        changedFiles: [],
        artifactIds: [],
        evidence: [],
        requiredCapabilities: ['code_review'],
        requestedTools: ['fs_read'],
        requestedPermissions: ['workspace_read'],
        requestedActions: [],
        lineage: ['t1'],
        handoffDepth: 1,
        requestKey: 'handoff:abc',
      },
      editableDraft: {
        resolvedToAgentId: 'ag_reviewer',
        pending: ['Review'],
        acceptanceCriteria: ['No blockers'],
        instructions: '',
      },
      systemRiskLevel: 'medium',
      systemRiskReasons: [],
      lineage: ['t1'],
      handoffDepth: 1,
      requestKey: 'handoff:abc',
      requestedEventId: 'tev_requested',
      status: 'pending',
      version: 0,
      createdAt: 1,
    }

    useAppStore.getState().applyEvent({
      type: 'handoff.pending',
      conversationId: 'conv_1',
      timestamp: 1,
      pendingHandoff: pending,
    })

    expect(useAppStore.getState().pendingHandoffs[pending.id]).toEqual(pending)
    expect(useAppStore.getState().pendingHandoffIdsByConv.conv_1).toEqual([pending.id])

    useAppStore.getState().applyEvent({
      type: 'handoff.resolved',
      conversationId: 'conv_1',
      timestamp: 2,
      pendingId: pending.id,
      status: 'dispatched',
      dispatchedTaskId: 'task_child',
    })

    expect(useAppStore.getState().pendingHandoffs[pending.id].status).toBe('dispatched')
    expect(useAppStore.getState().pendingHandoffIdsByConv.conv_1).toEqual([])
  })

  it('stores task events ordered by event ordinal', () => {
    const later = taskEvent('tev_2', 2)
    const earlier = taskEvent('tev_1', 1)

    useAppStore.getState().applyEvent({
      type: 'task.event',
      conversationId: 'conv_1',
      timestamp: 2,
      event: later,
    })
    useAppStore.getState().applyEvent({
      type: 'task.event',
      conversationId: 'conv_1',
      timestamp: 1,
      event: earlier,
    })

    expect(useAppStore.getState().taskEventIdsByConversation.conv_1).toEqual(['tev_1', 'tev_2'])
  })
})

describe('app-store MCP tool approval events', () => {
  beforeEach(() => {
    resetStore()
  })

  it('stores and removes pending MCP tool approvals', () => {
    const pending: PendingMcpToolApproval = {
      id: 'pma_1',
      conversationId: 'conv_1',
      agentId: 'ag_custom',
      runId: 'run_1',
      serverName: 'github',
      toolName: 'write_issue',
      exportedToolName: 'mcp__github__write_issue',
      args: { title: 'Bug' },
      createdAt: 1,
    }

    useAppStore.getState().applyEvent({
      type: 'mcp_tool_approval.pending',
      conversationId: 'conv_1',
      timestamp: 1,
      pendingApproval: pending,
    })

    expect(useAppStore.getState().pendingMcpToolApprovalsByConv.conv_1).toEqual([pending])

    useAppStore.getState().applyEvent({
      type: 'mcp_tool_approval.resolved',
      conversationId: 'conv_1',
      timestamp: 2,
      pendingId: pending.id,
      approved: true,
    })

    expect(useAppStore.getState().pendingMcpToolApprovalsByConv.conv_1).toBeUndefined()
  })
})

function taskEvent(id: string, eventOrdinal: number): TaskEvent {
  return {
    id,
    conversationId: 'conv_1',
    dispatchTaskRowId: 'dtask_1',
    runId: 'run_1',
    taskId: 'task_1',
    agentId: 'ag_frontend',
    sequence: eventOrdinal,
    eventOrdinal,
    schemaVersion: 1,
    type: 'progress_reported',
    actorType: 'agent',
    actorId: 'ag_frontend',
    correlationId: 'run_1',
    payload: { type: 'progress', summary: `Progress ${eventOrdinal}` },
    createdAt: eventOrdinal,
  }
}

describe('app-store run failure cleanup', () => {
  beforeEach(() => {
    resetStore()
  })

  it('adds error results for unresolved tool calls when a run fails', () => {
    useAppStore.setState({
      messages: {
        msg_tool: {
          ...agentMessage('msg_tool', 'run_failed', 1),
          status: 'streaming',
          parts: [
            {
              type: 'tool_use',
              callId: 'call_bash',
              toolName: 'bash',
              args: { command: 'npm run dev' },
            },
          ],
        },
      },
      messageIdsByConv: { conv_1: ['msg_tool'] },
    })

    useAppStore.getState().applyEvent({
      type: 'run.end',
      conversationId: 'conv_1',
      timestamp: 2,
      runId: 'run_failed',
      status: 'failed',
      error: 'process exited with code 1',
    })

    const message = useAppStore.getState().messages.msg_tool
    expect(message.status).toBe('error')
    expect(message.parts).toContainEqual({
      type: 'tool_result',
      callId: 'call_bash',
      result: '工具调用未完成：本次运行失败。process exited with code 1',
      isError: true,
    })

    useAppStore.getState().applyEvent({
      type: 'tool.result',
      conversationId: 'conv_1',
      timestamp: 3,
      messageId: 'msg_tool',
      callId: 'call_bash',
      result: 'server fallback',
      isError: true,
    })

    const results = useAppStore
      .getState()
      .messages.msg_tool.parts.filter((part) => part.type === 'tool_result')
    expect(results).toHaveLength(1)
    expect(results[0]).toEqual({
      type: 'tool_result',
      callId: 'call_bash',
      result: 'server fallback',
      isError: true,
    })
  })

  it('does not duplicate existing tool results on aborted runs', () => {
    useAppStore.setState({
      messages: {
        msg_tool: {
          ...agentMessage('msg_tool', 'run_aborted', 1),
          status: 'streaming',
          parts: [
            {
              type: 'tool_use',
              callId: 'call_done',
              toolName: 'fs_read',
              args: { path: 'README.md' },
            },
            {
              type: 'tool_result',
              callId: 'call_done',
              result: 'ok',
              isError: false,
            },
          ],
        },
      },
      messageIdsByConv: { conv_1: ['msg_tool'] },
    })

    useAppStore.getState().applyEvent({
      type: 'run.end',
      conversationId: 'conv_1',
      timestamp: 2,
      runId: 'run_aborted',
      status: 'aborted',
    })

    const message = useAppStore.getState().messages.msg_tool
    expect(message.status).toBe('aborted')
    expect(message.parts.filter((part) => part.type === 'tool_result')).toHaveLength(1)
  })
})

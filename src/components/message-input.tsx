'use client'

import {
  Archive,
  AlertTriangle,
  Bot,
  CircleHelp,
  Download,
  Paperclip,
  Rocket,
  Send,
  Settings,
  Shield,
  Sparkles,
  Square,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { useEffect, useMemo, useRef, useState } from 'react'

import { AgentAvatar } from '@/components/agent-avatar'
import { AttachmentChip, PendingAttachmentChip } from '@/components/attachment-chip'
import { QuotedMessage } from '@/components/quoted-message'
import { SlashCommandHelpDialog } from '@/components/slash-command-help-dialog'
import { SlashCommandMenu, type SlashCommandItem } from '@/components/slash-command-menu'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import type { AgentRow, ConversationWithMeta, MessageRow } from '@/db/schema'
import {
  abortRun,
  clearConversationHistory as clearConversationHistoryAPI,
  compactConversation as compactConversationAPI,
  fetchMessages,
  reviseDispatchPlan,
  sendMessage as sendMessageAPI,
  setFsWriteApprovalMode,
  uploadAttachment as uploadAttachmentAPI,
} from '@/lib/api'
import { getToolDisplayName } from '@/lib/tool-display'
import { emitUiCommand } from '@/lib/ui-command-events'
import { cn } from '@/lib/utils'
import { useAppStore, usePendingAttachments, usePendingPlanReviewForConversation, useTopLevelRunningRuns } from '@/stores/app-store'

interface MentionTrigger {
  start: number // textarea 中 @ 字符的 index
  query: string // @ 之后到光标之间的字符
}

interface SlashTrigger {
  start: number
  query: string
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'deploy',
    command: '/deploy',
    label: '部署产物',
    description: '部署当前会话的网页产物',
    icon: Rocket,
  },
  {
    id: 'compact',
    command: '/compact',
    label: '压缩上下文',
    description: '将早期对话压缩成后续模型读取的摘要',
    icon: Archive,
  },
  {
    id: 'help',
    command: '/help',
    label: '命令帮助',
    description: '查看可用命令',
    icon: CircleHelp,
  },
  {
    id: 'export',
    command: '/export',
    label: '导出会话',
    description: '下载当前会话的 Markdown 记录',
    icon: Download,
  },
  {
    id: 'clear',
    command: '/clear',
    label: '清空历史',
    description: '删除当前会话历史消息',
    icon: Trash2,
  },
  {
    id: 'settings',
    command: '/settings',
    label: '设置',
    description: '打开设置',
    icon: Settings,
  },
  {
    id: 'agents',
    command: '/agents',
    label: 'Agents',
    description: '打开 Agent 管理',
    icon: Bot,
  },
]

function buildConversationExportMarkdown({
  agents,
  conversation,
  conversationId,
  messages,
}: {
  agents: Record<string, AgentRow>
  conversation: ConversationWithMeta | undefined
  conversationId: string
  messages: MessageRow[]
}): string {
  const title = conversation?.title ?? conversationId
  const lines = [
    `# ${title}`,
    '',
    `- Conversation ID: ${conversationId}`,
    `- Exported At: ${new Date().toISOString()}`,
    `- Messages: ${messages.length}`,
    '',
  ]

  messages.forEach((message, index) => {
    lines.push(`## ${index + 1}. ${messageAuthor(message, agents)}`)
    lines.push('')
    lines.push(`_Status: ${message.status} | Created: ${new Date(message.createdAt).toISOString()}_`)
    lines.push('')
    for (const part of message.parts) {
      lines.push(renderMessagePartForExport(part))
      lines.push('')
    }
  })

  return lines.join('\n').trimEnd() + '\n'
}

function messageAuthor(message: MessageRow, agents: Record<string, AgentRow>): string {
  if (message.role === 'user') return 'User'
  if (message.role === 'system') return 'System'
  return message.agentId ? (agents[message.agentId]?.name ?? `Agent ${message.agentId}`) : 'Agent'
}

function renderMessagePartForExport(part: MessageRow['parts'][number]): string {
  switch (part.type) {
    case 'text':
      return part.content
    case 'thinking':
      return `> Thinking\n>\n${blockquote(part.content)}`
    case 'code':
      return ['```' + (part.language ?? ''), part.content, '```'].join('\n')
    case 'tool_use':
      return [
        `Tool Use: ${getToolDisplayName(part.toolName)} (${part.toolName})`,
        '```json',
        stringifyForExport(part.args),
        '```',
      ].join('\n')
    case 'tool_result':
      return [
        `Tool Result${part.isError ? ' (error)' : ''}: ${part.callId}`,
        '```json',
        stringifyForExport(part.result),
        '```',
      ].join('\n')
    case 'artifact_ref':
      return `[Artifact: ${part.artifactId}]`
    case 'deploy_status':
      return part.deployment.status === 'ready'
        ? `[Deployment: ${part.deployment.title} ${formatDeploymentSourceLabel(part.deployment)} (${part.deployment.previewPath})]`
        : `[Deployment failed: ${part.deployment.title} (${part.deployment.error ?? 'unknown error'})]`
    case 'deploy_candidates':
      return `[Deployment candidates: ${part.candidates
        .map((candidate) => `${candidate.title} v${candidate.version} (${candidate.artifactId})`)
        .join(', ')}]`
    case 'image_attachment':
    case 'file_attachment':
      return `[Attachment: ${part.fileName} (${part.attachmentId}, ${part.mimeType}, ${part.size} bytes)]`
  }
}

function formatDeploymentSourceLabel(
  deployment: Extract<MessageRow['parts'][number], { type: 'deploy_status' }>['deployment'],
): string {
  if (deployment.sourceType === 'workspace') {
    return `workspace=${deployment.workspacePath ?? 'unknown'}`
  }
  return `v${deployment.version}`
}

function blockquote(text: string): string {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
}

function stringifyForExport(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

function downloadMarkdownFile(title: string, content: string): void {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const fileName = `${safeFileName(title)}-${timestamp}.md`
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

function safeFileName(value: string): string {
  const cleaned = value.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim()
  return (cleaned || 'conversation').slice(0, 80)
}

export function MessageInput({ conversationId }: { conversationId: string }) {
  const [content, setContent] = useState('')
  const [mentionedIds, setMentionedIds] = useState<string[]>([])
  const [trigger, setTrigger] = useState<MentionTrigger | null>(null)
  const [highlight, setHighlight] = useState(0)
  const [slashTrigger, setSlashTrigger] = useState<SlashTrigger | null>(null)
  const [slashHighlight, setSlashHighlight] = useState(0)
  const [slashHelpOpen, setSlashHelpOpen] = useState(false)
  const [clearHistoryOpen, setClearHistoryOpen] = useState(false)
  const [clearingHistory, setClearingHistory] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [sending, setSending] = useState(false)
  const [aborting, setAborting] = useState(false)
  const [uploading, setUploading] = useState<Array<{ tempId: string; name: string }>>([])

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const addLocalUserMessage = useAppStore((s) => s.addLocalUserMessage)
  const upsertMessage = useAppStore((s) => s.upsertMessage)
  const replaceLocalMessageId = useAppStore((s) => s.replaceLocalMessageId)
  const clearConversationHistory = useAppStore((s) => s.clearConversationHistory)
  const conversation = useAppStore((s) => s.conversations[conversationId])
  const upsertConversation = useAppStore((s) => s.upsertConversation)
  const agents = useAppStore((s) => s.agents)
  const runningRuns = useTopLevelRunningRuns(conversationId)
  const isRunning = runningRuns.length > 0
  // 计划待审批时，输入框改作「对计划提修改意见」用——即使 orchestrator run 仍在 running 也放开
  const planReview = usePendingPlanReviewForConversation(conversationId)
  const composerLocked = isRunning && !planReview
  const pending = usePendingAttachments(conversationId)
  const addPendingAttachment = useAppStore((s) => s.addPendingAttachment)
  const removePendingAttachment = useAppStore((s) => s.removePendingAttachment)
  const clearPendingAttachments = useAppStore((s) => s.clearPendingAttachments)
  const [modeBusy, setModeBusy] = useState(false)

  // 引用回复目标
  const replyTargetId = useAppStore((s) => s.replyTargetByConv[conversationId])
  const replyMessage = useAppStore((s) => (replyTargetId ? s.messages[replyTargetId] : null))
  const setReplyTarget = useAppStore((s) => s.setReplyTarget)
  const pendingQuote = useAppStore((s) => s.pendingQuoteForInput)
  const setPendingQuote = useAppStore((s) => s.setPendingQuote)

  // 拿到 pendingQuote 后聚焦输入框，方便用户立刻输指令
  useEffect(() => {
    if (pendingQuote) textareaRef.current?.focus()
  }, [pendingQuote])

  const isGroup = conversation?.mode === 'group'

  // 可被 @ 的 agent：群聊里所有成员，包含 Orchestrator
  // (@ Orchestrator 是合法语义：用户明确请求 Orchestrator 接手)
  const candidates = useMemo<AgentRow[]>(() => {
    if (!conversation) return []
    return conversation.agentIds
      .map((id) => agents[id])
      .filter((a): a is AgentRow => Boolean(a))
  }, [conversation, agents])

  // 过滤候选
  const filtered = useMemo(() => {
    if (!trigger) return []
    const q = trigger.query.toLowerCase()
    if (!q) return candidates
    return candidates.filter((a) => a.name.toLowerCase().includes(q))
  }, [trigger, candidates])

  const slashCommands = useMemo<SlashCommandItem[]>(
    () =>
      SLASH_COMMANDS.map((command) => {
        if (command.id === 'deploy') {
          return {
            ...command,
            description:
              pending.length > 0 || uploading.length > 0
                ? '请先移除附件'
                : isRunning
                  ? '请先中止正在运行的 Agent'
                  : command.description,
            disabled: sending || isRunning || pending.length > 0 || uploading.length > 0,
          }
        }
        if (command.id === 'compact') {
          return {
            ...command,
            description:
              pending.length > 0 || uploading.length > 0
                ? '请先移除附件'
                : command.description,
            disabled: sending || isRunning || pending.length > 0 || uploading.length > 0,
          }
        }
        if (command.id === 'export') {
          return {
            ...command,
            description: exporting ? '正在导出当前会话' : command.description,
            disabled: exporting,
          }
        }
        if (command.id === 'clear') {
          return {
            ...command,
            description: isRunning
              ? '请先中止正在运行的 Agent'
              : clearingHistory
                ? '正在清空会话历史'
                : command.description,
            disabled: isRunning || clearingHistory,
          }
        }
        return command
      }),
    [clearingHistory, exporting, isRunning, pending.length, sending, uploading.length],
  )

  const filteredSlashCommands = useMemo(() => {
    if (!slashTrigger) return []
    const q = slashTrigger.query.toLowerCase()
    if (!q) return slashCommands
    return slashCommands.filter((command) =>
      [
        command.id,
        command.command,
        command.command.slice(1),
        command.label,
        command.description,
      ].some((value) => value.toLowerCase().includes(q)),
    )
  }, [slashTrigger, slashCommands])

  // 候选变化时重置高亮项
  useEffect(() => {
    setHighlight(0)
  }, [trigger?.query, filtered.length])

  useEffect(() => {
    setSlashHighlight(0)
  }, [slashTrigger?.query, filteredSlashCommands.length])

  // 切换会话清空 state（pending 由 store 自己分桶，不需要在这里清）
  useEffect(() => {
    setContent('')
    setMentionedIds([])
    setTrigger(null)
    setSlashTrigger(null)
    setUploading([])
  }, [conversationId])

  const mentionedAgents = mentionedIds.map((id) => agents[id]).filter(Boolean)

  const detectSlashTrigger = (text: string, cursor: number): SlashTrigger | null => {
    const beforeCursor = text.slice(0, cursor)
    const slashIndex = beforeCursor.lastIndexOf('/')
    if (slashIndex < 0) return null
    if (beforeCursor.slice(0, slashIndex).trim().length > 0) return null

    const query = beforeCursor.slice(slashIndex + 1)
    if (/\s/.test(query)) return null
    return { start: slashIndex, query }
  }

  const updateInputTriggers = (text: string, cursor: number) => {
    const slash = detectSlashTrigger(text, cursor)
    if (slash) {
      setSlashTrigger(slash)
      setTrigger(null)
      return
    }

    setSlashTrigger(null)
    updateMentionTrigger(text, cursor)
  }

  // —— 触发检测：从光标往前找 @，遇 whitespace 则放弃；@ 前必须是 word boundary
  const updateMentionTrigger = (text: string, cursor: number) => {
    if (!isGroup) return setTrigger(null)
    let i = cursor - 1
    while (i >= 0) {
      const c = text[i]
      if (c === '@') {
        const before = i === 0 ? ' ' : text[i - 1]
        if (/\s/.test(before)) {
          setTrigger({ start: i, query: text.slice(i + 1, cursor) })
          return
        }
        setTrigger(null)
        return
      }
      if (/\s/.test(c)) {
        setTrigger(null)
        return
      }
      i--
    }
    setTrigger(null)
  }

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    setContent(value)
    updateInputTriggers(value, e.target.selectionStart)
  }

  // 光标移动（鼠标点击 / 方向键）也要重新判断
  const handleSelect = () => {
    const cursor = textareaRef.current?.selectionStart ?? 0
    updateInputTriggers(content, cursor)
  }

  const fillMention = (agent: AgentRow) => {
    if (!trigger || !textareaRef.current) return
    const cursor = textareaRef.current.selectionStart ?? content.length
    const insertText = `@${agent.name} `
    const newContent =
      content.slice(0, trigger.start) + insertText + content.slice(cursor)
    setContent(newContent)
    setMentionedIds((prev) => (prev.includes(agent.id) ? prev : [...prev, agent.id]))
    setTrigger(null)
    setSlashTrigger(null)

    // 把光标移到插入的尾部
    requestAnimationFrame(() => {
      const newPos = trigger.start + insertText.length
      textareaRef.current?.setSelectionRange(newPos, newPos)
      textareaRef.current?.focus()
    })
  }

  const removeMention = (id: string) => {
    setMentionedIds((prev) => prev.filter((x) => x !== id))
  }

  const removePending = (id: string) => {
    removePendingAttachment(conversationId, id)
  }

  const handleFileSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const list = Array.from(files)
    const placeholders = list.map((f) => ({ tempId: nanoid(), name: f.name }))
    setUploading((prev) => [...prev, ...placeholders])

    await Promise.all(
      list.map(async (file, i) => {
        const tempId = placeholders[i].tempId
        try {
          const att = await uploadAttachmentAPI(conversationId, file)
          addPendingAttachment(conversationId, att)
        } catch (err) {
          console.error('[MessageInput] upload failed', err)
        } finally {
          setUploading((prev) => prev.filter((p) => p.tempId !== tempId))
        }
      }),
    )
  }

  const clearSlashCommandInput = () => {
    setContent('')
    setMentionedIds([])
    setTrigger(null)
    setSlashTrigger(null)
  }

  const clearComposerDraft = () => {
    clearSlashCommandInput()
    clearPendingAttachments(conversationId)
    if (pendingQuote) setPendingQuote(null)
    if (replyTargetId) setReplyTarget(conversationId, null)
  }

  const executeExportCommand = async () => {
    if (exporting) return
    clearSlashCommandInput()
    setExporting(true)
    try {
      const messages = await fetchMessages(conversationId)
      const markdown = buildConversationExportMarkdown({
        agents,
        conversation,
        conversationId,
        messages,
      })
      downloadMarkdownFile(conversation?.title ?? conversationId, markdown)
    } catch (err) {
      console.error('[MessageInput] export failed', err)
    } finally {
      setExporting(false)
    }
  }

  const confirmClearHistory = async () => {
    if (clearingHistory || isRunning) return
    setClearingHistory(true)
    try {
      const result = await clearConversationHistoryAPI(conversationId)
      clearConversationHistory(conversationId, result.conversation)
      clearComposerDraft()
      setClearHistoryOpen(false)
    } catch (err) {
      console.error('[MessageInput] clear history failed', err)
    } finally {
      setClearingHistory(false)
    }
  }

  const executeCompactCommand = async () => {
    if (sending || isRunning || pending.length > 0 || uploading.length > 0) return
    clearSlashCommandInput()
    if (pendingQuote) setPendingQuote(null)
    if (replyTargetId) setReplyTarget(conversationId, null)
    setSending(true)
    try {
      const result = await compactConversationAPI(conversationId)
      upsertMessage(result.message)
    } catch (err) {
      console.error('[MessageInput] compact failed', err)
    } finally {
      setSending(false)
    }
  }

  const executeDeployCommand = async () => {
    if (sending || isRunning || pending.length > 0 || uploading.length > 0) return
    clearSlashCommandInput()
    if (pendingQuote) setPendingQuote(null)
    if (replyTargetId) setReplyTarget(conversationId, null)

    const tempId = `temp_${nanoid()}`
    addLocalUserMessage({
      tempId,
      conversationId,
      content: '/deploy',
      mentionedAgentIds: [],
      attachments: [],
    })
    setSending(true)
    try {
      const result = await sendMessageAPI(conversationId, { content: '/deploy' })
      replaceLocalMessageId(tempId, result.messageId)
      upsertReturnedMessages(result.messages)
    } catch (err) {
      console.error('[MessageInput] deploy failed', err)
    } finally {
      setSending(false)
    }
  }

  const upsertReturnedMessages = (messages: MessageRow[] | undefined) => {
    for (const message of messages ?? []) upsertMessage(message)
  }

  const executeSlashCommand = async (command: SlashCommandItem) => {
    if (command.disabled) return
    switch (command.id) {
      case 'deploy':
        await executeDeployCommand()
        break
      case 'compact':
        await executeCompactCommand()
        break
      case 'help':
        clearSlashCommandInput()
        setSlashHelpOpen(true)
        break
      case 'export':
        await executeExportCommand()
        break
      case 'clear':
        clearSlashCommandInput()
        setClearHistoryOpen(true)
        break
      case 'settings':
        clearSlashCommandInput()
        emitUiCommand('open-settings')
        break
      case 'agents':
        clearSlashCommandInput()
        emitUiCommand('open-agents')
        break
      default:
        break
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashTrigger && filteredSlashCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSlashHighlight((i) => (i + 1) % filteredSlashCommands.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSlashHighlight(
          (i) => (i - 1 + filteredSlashCommands.length) % filteredSlashCommands.length,
        )
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        const command = filteredSlashCommands[slashHighlight]
        if (command) void executeSlashCommand(command)
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setSlashTrigger(null)
        return
      }
    }
    // 在 popup 打开时，方向键/Enter/Esc 走 popup
    if (trigger && filtered.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlight((i) => (i + 1) % filtered.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlight((i) => (i - 1 + filtered.length) % filtered.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        fillMention(filtered[highlight])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setTrigger(null)
        return
      }
    }

    // 默认 Enter 提交
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void submit()
    }
  }

  const submit = async () => {
    const text = content.trim()
    const hasAttachments = pending.length > 0

    // 计划审批中：把输入当作对计划的自然语言修改意见，交给 Orchestrator 重排（不走普通发送）。
    // 反馈会由服务端落库 + 广播成一条 user 消息回显到对话。
    if (planReview) {
      if (!text || sending) return
      setContent('')
      setSending(true)
      try {
        await reviseDispatchPlan(conversationId, planReview.planId, text)
      } catch (err) {
        console.error('[MessageInput] revise plan failed', err)
      } finally {
        setSending(false)
      }
      return
    }

    if ((!text && !hasAttachments) || sending || isRunning) return

    const exactSlashCommand = slashCommands.find((command) => command.command === text)
    if (exactSlashCommand) {
      await executeSlashCommand(exactSlashCommand)
      return
    }

    // 选区改写：把 pendingQuote 注入消息开头（XML 块给 LLM 当上下文）
    const finalContent = pendingQuote
      ? `<quoted_selection source="${pendingQuote.sourceLabel}"${pendingQuote.artifactId ? ` artifactId="${pendingQuote.artifactId}"` : ''}${pendingQuote.filePath ? ` filePath="${pendingQuote.filePath}"` : ''}>\n${pendingQuote.text}\n</quoted_selection>\n\n${text}`
      : text

    const tempId = `temp_${nanoid()}`
    const parentId = replyTargetId ?? undefined
    addLocalUserMessage({
      tempId,
      conversationId,
      content: finalContent,
      mentionedAgentIds: mentionedIds,
      parentMessageId: parentId,
      attachments: pending,
    })
    setContent('')
    setMentionedIds([])
    setTrigger(null)
    setSlashTrigger(null)
    if (pendingQuote) setPendingQuote(null)
    const attachmentIds = pending.map((a) => a.id)
    clearPendingAttachments(conversationId)
    if (replyTargetId) setReplyTarget(conversationId, null)
    setSending(true)

    try {
      const result = await sendMessageAPI(conversationId, {
        content: finalContent,
        mentionedAgentIds: mentionedIds,
        parentMessageId: parentId,
        attachmentIds,
      })
      replaceLocalMessageId(tempId, result.messageId)
      upsertReturnedMessages(result.messages)
    } catch (err) {
      console.error('[MessageInput] send failed', err)
    } finally {
      setSending(false)
    }
  }

  const abortAll = async () => {
    if (aborting) return
    setAborting(true)
    try {
      await Promise.allSettled(runningRuns.map((r) => abortRun(r.id)))
    } finally {
      setAborting(false)
    }
  }

  const approvalMode = conversation?.fsWriteApprovalMode ?? 'review'
  const draftReady = content.trim().length > 0 || pending.length > 0 || uploading.length > 0 || !!replyMessage || !!pendingQuote
  const routeReady = isGroup || !!replyMessage || !!pendingQuote || mentionedAgents.length > 0
  const sendReady = !composerLocked && (draftReady || pending.length > 0 || uploading.length > 0)
  const composerStateLabel = planReview
    ? '计划修改模式'
    : composerLocked
      ? 'Agent 运行中'
      : sendReady
        ? 'Ready to send'
        : 'Waiting for input'
  const toggleApprovalMode = async () => {
    if (modeBusy || !conversation) return
    const nextMode = approvalMode === 'review' ? 'auto' : 'review'
    setModeBusy(true)
    try {
      const updated = await setFsWriteApprovalMode(conversationId, nextMode)
      upsertConversation(updated)
    } catch (err) {
      console.error('[MessageInput] toggle approval mode failed', err)
    } finally {
      setModeBusy(false)
    }
  }

  return (
    <div className="surface-panel-strong relative shrink-0 overflow-hidden rounded-[32px] px-3.5 py-3.5 md:px-4 md:py-4">
      <div className="mx-auto w-full max-w-5xl">
        <div className="mb-3 grid gap-2 sm:grid-cols-4">
          {[
            { label: 'Draft', detail: draftReady ? 'Draft ready' : 'Compose', active: draftReady },
            { label: 'Route', detail: routeReady ? (isGroup ? '@ Mention' : 'Context linked') : 'Single chat', active: routeReady },
            { label: 'Review', detail: approvalMode === 'review' ? 'Manual gate' : 'Auto write', active: approvalMode === 'review' },
            { label: 'Send', detail: composerLocked ? 'Locked' : sendReady ? 'Ready' : 'Waiting', active: sendReady },
          ].map((step, index) => (
            <div
              key={step.label}
              className={cn(
                'surface-panel-soft rounded-[18px] px-3 py-2 text-[10px] uppercase tracking-[0.18em] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md',
                step.active
                  ? 'border-primary/30 bg-primary/5 text-foreground'
                  : 'text-muted-foreground',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span>{step.label}</span>
                <span className="text-[9px] tracking-[0.12em] text-muted-foreground">{index + 1}/4</span>
              </div>
                <div className="mt-0.5 text-xs font-medium normal-case tracking-normal text-foreground">
                  {step.detail}
                </div>
            </div>
          ))}
        </div>

        <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[10px]">
          <span className="surface-panel-soft rounded-full px-2 py-0.5 font-medium uppercase tracking-[0.18em] text-muted-foreground shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            Compose
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium uppercase tracking-[0.18em] shadow-sm',
              composerLocked
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : planReview
                  ? 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
            )}
          >
            <span
              className={cn(
                'size-1.5 rounded-full',
                composerLocked ? 'bg-amber-500' : planReview ? 'bg-blue-500' : 'bg-emerald-500',
              )}
            />
            {composerStateLabel}
          </span>
          <span className="surface-panel-soft rounded-full px-2 py-0.5 text-muted-foreground shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            Enter 发送
          </span>
          <span className="surface-panel-soft rounded-full px-2 py-0.5 text-muted-foreground shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            Shift+Enter 换行
          </span>
          {isGroup && (
            <span className="surface-panel-soft rounded-full px-2 py-0.5 text-muted-foreground shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
              @ 指定 Agent
            </span>
          )}
          <span
            className={cn(
              'ml-auto rounded-full border px-2 py-0.5 font-medium shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md',
              approvalMode === 'review'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-[#FE3B25]/30 bg-[#FE3B25]/10 text-[#FE3B25]',
            )}
          >
            {approvalMode === 'review' ? 'Review 写入' : 'Auto 写入'}
          </span>
        </div>

      {/* 引用预览 */}
      {replyMessage && (
        <div className="mb-3">
          <QuotedMessage
            message={replyMessage}
            variant="compose"
            onDismiss={() => setReplyTarget(conversationId, null)}
          />
        </div>
      )}

      {/* 选区改写引用块 */}
      {pendingQuote && (
        <div className="mb-3 flex items-start gap-2 rounded-[20px] border border-[#3370FF]/20 bg-[#3370FF]/[0.06] px-3 py-2 text-xs shadow-sm">
          <Sparkles className="mt-0.5 size-3 shrink-0 text-[#3370FF]" />
          <div className="min-w-0 flex-1">
            <div className="font-medium text-[#3370FF]">
              {pendingQuote.kind === 'ask' ? '提问' : '改写'} · {pendingQuote.sourceLabel}
            </div>
            <pre className="mt-0.5 line-clamp-3 whitespace-pre-wrap break-words font-mono text-[10px] text-muted-foreground">
              {pendingQuote.text}
            </pre>
            <div className="mt-0.5 text-[10px] text-muted-foreground/70">
              {pendingQuote.kind === 'ask'
                ? '在下方输入框写你的问题，发送时会带上这段引用一起发给 Agent'
                : '在下方输入框写改写指令，发送时会作为引用一起发给 Agent'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPendingQuote(null)}
            className="shrink-0 rounded-full border border-border/60 bg-background/80 p-0.5 text-muted-foreground shadow-sm hover:bg-accent hover:text-foreground"
            title="取消引用"
          >
            <X className="size-3" />
          </button>
        </div>
      )}

      {/* Attachments chips */}
      {(pending.length > 0 || uploading.length > 0) && (
        <div className="mb-3 flex flex-wrap gap-2">
          {pending.map((a) => (
            <AttachmentChip
              key={a.id}
              attachment={{
                id: a.id,
                fileName: a.fileName,
                size: a.size,
                mimeType: a.mimeType,
                kind: a.kind,
              }}
              context="compose"
              onRemove={() => removePending(a.id)}
            />
          ))}
          {uploading.map((u) => (
            <PendingAttachmentChip key={u.tempId} fileName={u.name} />
          ))}
        </div>
      )}

      {/* 已确认的 mention chips */}
      {mentionedAgents.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground">@ 指定</span>
          {mentionedAgents.map((a) => (
            <span
              key={a.id}
              className="inline-flex items-center gap-1 rounded-full border border-primary/15 bg-primary/10 py-0.5 pl-1 pr-1.5 text-xs text-primary shadow-sm"
            >
              <AgentAvatar agent={a} size="xs" />
              <span>{a.name}</span>
              <button
                type="button"
                onClick={() => removeMention(a.id)}
                className="rounded-full p-0.5 hover:bg-primary/20"
                title="移除"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <Dialog
        open={clearHistoryOpen}
        onOpenChange={(open) => {
          if (!clearingHistory) setClearHistoryOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-destructive" />
              清空会话历史？
            </DialogTitle>
            <DialogDescription>
              将删除当前会话的所有历史消息、运行记录和上下文压缩摘要，无法撤销。产物、附件和
              workspace 文件不会被删除。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={clearingHistory}
              onClick={() => setClearHistoryOpen(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={clearingHistory || isRunning}
              onClick={() => void confirmClearHistory()}
            >
              {clearingHistory ? '清空中...' : '清空历史'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SlashCommandHelpDialog
        open={slashHelpOpen}
        commands={SLASH_COMMANDS}
        onOpenChange={setSlashHelpOpen}
      />

      <SlashCommandMenu
        commands={slashTrigger ? filteredSlashCommands : []}
        highlightedIndex={slashHighlight}
        onHighlight={setSlashHighlight}
        onSelect={(command) => void executeSlashCommand(command)}
      />

      {/* @ Mention popup */}
      {trigger && filtered.length > 0 && (
        <div className="absolute bottom-full left-3 right-3 mb-2 max-h-60 overflow-y-auto rounded-[20px] border border-border/70 bg-popover p-1 shadow-[0_20px_50px_rgba(15,23,42,0.18)] backdrop-blur-xl">
          <div className="px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            选择 Agent · ↑↓ 切换 · Enter 确认 · Esc 取消
          </div>
          {filtered.map((a, i) => (
            <button
              key={a.id}
              type="button"
              onMouseDown={(e) => {
                // 阻止 textarea 失焦，否则 selectionStart 拿不到正确位置
                e.preventDefault()
                fillMention(a)
              }}
              onMouseEnter={() => setHighlight(i)}
              className={cn(
                'flex w-full items-center gap-2 rounded-[14px] px-2.5 py-2 text-left transition',
                i === highlight && 'bg-accent shadow-sm',
              )}
            >
              <AgentAvatar agent={a} size="xs" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium">{a.name}</div>
                <div className="truncate text-[10px] text-muted-foreground">{a.description}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <Textarea
          ref={textareaRef}
          data-testid="composer-input"
          value={content}
          onChange={handleChange}
          onSelect={handleSelect}
          onKeyDown={handleKeyDown}
          placeholder={
            planReview
              ? '对计划提修改意见，或点上方执行/拒绝…'
              : isRunning
                ? '当前有 Agent 正在响应…'
                : isGroup
                  ? '输入消息，@ 指定 Agent，Enter 发送，Shift+Enter 换行'
                  : '输入消息，Enter 发送，Shift+Enter 换行'
          }
          className="min-h-[52px] max-h-40 resize-none rounded-[24px] border-border/70 bg-background/90 px-3.5 py-3 shadow-sm transition duration-200 placeholder:text-muted-foreground/75 focus-visible:-translate-y-0.5 focus-visible:bg-background focus-visible:shadow-md"
          disabled={composerLocked}
        />

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {/* 文件上传 */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFileSelect(e.target.files)
              e.target.value = '' // 允许同名文件再次选择
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRunning}
            title="附件 / 图片"
            className="h-11 rounded-[20px] border-border/70 bg-background/80 px-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <Paperclip className="size-4" />
            <span className="ml-2">附件</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void toggleApprovalMode()}
            disabled={modeBusy}
            title={
              approvalMode === 'review'
                ? 'Review 模式 · Agent 写入需审批（点击切到 Auto，直接生效 ⚠）'
                : '⚠ Auto 模式 · Agent 写入直接生效（点击切回 Review）'
            }
            className={cn(
              'h-11 rounded-[20px] border-border/70 bg-background/80 px-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md',
              approvalMode === 'review'
                ? 'text-emerald-600 hover:text-emerald-700 dark:text-emerald-400'
                : 'text-[#FE3B25] hover:text-[#FE3B25] dark:text-[#FE3B25]',
            )}
          >
            {approvalMode === 'review' ? (
              <Shield className="size-4" />
            ) : (
              <Zap className="size-4" />
            )}
            <span className="ml-2">{approvalMode === 'review' ? 'Review' : 'Auto'}</span>
          </Button>
          {composerLocked ? (
            <Button
              onClick={() => void abortAll()}
              disabled={aborting}
              variant="destructive"
              title="中止全部"
              data-testid="composer-abort"
              className="h-11 rounded-[20px] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:col-span-2 lg:col-span-1 xl:col-span-2"
            >
              <Square className="size-4 fill-current" />
              <span className="ml-2">{aborting ? '中止中...' : '中止全部'}</span>
            </Button>
          ) : (
            <Button
              onClick={() => void submit()}
              disabled={(!content.trim() && pending.length === 0) || sending}
              title="发送 (Enter)"
              data-testid="composer-send"
              className="h-11 rounded-[20px] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:col-span-2 lg:col-span-1 xl:col-span-2"
            >
              <Send className="size-4" />
              <span className="ml-2">{sending ? '发送中...' : '发送'}</span>
            </Button>
          )}
        </div>
      </div>

        {pending.length > 0 && (
          <div className="mt-3 rounded-[18px] border border-dashed border-border/70 bg-background/80 px-3 py-2 text-[10px] leading-5 text-muted-foreground shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            已附加 {pending.length} 个文件，发送后会与消息一起进入会话上下文。
          </div>
        )}
      </div>
    </div>
  )
}

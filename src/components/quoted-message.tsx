'use client'

import { CornerUpLeft, X } from 'lucide-react'

import { AgentAvatar } from '@/components/agent-avatar'
import type { MessageRow } from '@/db/schema'
import { getToolDisplayName } from '@/lib/tool-display'
import { cn } from '@/lib/utils'
import type { MessagePart } from '@/shared/types'
import { useAppStore } from '@/stores/app-store'

/**
 * 共享的「被引用消息预览」组件。
 *
 * `variant='preview'`：出现在新消息卡片内部（顶部），样式较紧凑
 * `variant='compose'`：出现在 MessageInput 顶部，带关闭按钮
 */
export function QuotedMessage({
  message,
  variant,
  onDismiss,
  onClick,
}: {
  message: MessageRow
  variant: 'preview' | 'compose'
  onDismiss?: () => void
  onClick?: () => void
}) {
  const agentsMap = useAppStore((s) => s.agents)
  const agent = message.agentId ? agentsMap[message.agentId] : null

  const summary = extractMessageSummary(message.parts)
  const speakerName = message.role === 'user' ? '用户' : agent?.name ?? 'Unknown'

  return (
    <div
      className={cn(
        'surface-panel-soft flex items-start gap-2 rounded-[22px] border border-primary/15 border-l-[4px] border-l-primary/55 bg-[linear-gradient(180deg,rgba(51,112,255,0.08),rgba(51,112,255,0.03))] px-3 py-2.5 text-xs shadow-sm transition-[transform,box-shadow,border-color,background-color] duration-200',
        onClick &&
          'cursor-pointer hover:-translate-y-0.5 hover:border-primary/25 hover:bg-[linear-gradient(180deg,rgba(51,112,255,0.12),rgba(51,112,255,0.06))] hover:shadow-md',
      )}
      onClick={onClick}
    >
      {variant === 'compose' && <CornerUpLeft className="mt-0.5 size-3 shrink-0 text-muted-foreground" />}
      {agent ? (
        <AgentAvatar agent={agent} size="xs" />
      ) : (
        <div className="mt-0.5 size-4 shrink-0 rounded-full bg-muted-foreground/20" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            回复 {speakerName}
          </div>
          <span className="rounded-full border border-border/70 bg-background/85 px-1.5 py-0.5 text-[10px] text-muted-foreground shadow-sm">
            引用
          </span>
        </div>
        <div className="mt-0.5 line-clamp-2 text-muted-foreground/80 leading-5">{summary}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDismiss()
          }}
          className="rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          title="取消引用"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  )
}

/** 提取消息的单行预览（≤80 字符），用于 QuotedMessage / PinnedMessagesBar 等。 */
export function extractMessageSummary(parts: MessagePart[]): string {
  for (const p of parts) {
    if (p.type === 'text' && p.content) return p.content.slice(0, 80)
  }
  for (const p of parts) {
    if (p.type === 'code') return `[代码块 ${p.language || ''}]`
    if (p.type === 'tool_use') return `[调用 ${getToolDisplayName(p.toolName)}]`
    if (p.type === 'artifact_ref') return `[产物引用]`
    if (p.type === 'thinking' && p.content) return `[思考] ${p.content.slice(0, 60)}`
  }
  return '(空消息)'
}

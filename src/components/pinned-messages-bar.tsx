'use client'

import { ChevronDown, ChevronUp, Pin, X } from 'lucide-react'
import { useState, useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import { AgentAvatar } from '@/components/agent-avatar'
import { extractMessageSummary } from '@/components/quoted-message'
import type { MessageRow } from '@/db/schema'
import { toggleMessagePin } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAppStore, usePinnedMessagesForConversation } from '@/stores/app-store'

/**
 * 「已 pin 消息」横幅。挂在 ChatPanel 的 chat tab 视图顶部，MessageList 之上。
 *
 * - 0 条：不渲染
 * - 1 条：直接展示单行预览
 * - >1 条：默认折叠为「📌 N 条已 pin 消息 ▼」单行汇总，点击展开
 *
 * pin 状态由 conversation.pinnedMessageIds 驱动，影响 LLM 长期上下文
 * （agent-runner 在拼 system prompt 时会注入 <pinned_messages> 块）。
 */
export function PinnedMessagesBar({ conversationId }: { conversationId: string }) {
  const pinned = usePinnedMessagesForConversation(conversationId)
  const [expanded, setExpanded] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const items = root.querySelectorAll<HTMLElement>('[data-pin-item]')
      const tl = gsap.timeline({ defaults: { ease: 'power2.out' } })
      tl.fromTo(root, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.35 }, 0)
      if (items.length > 0) {
        tl.fromTo(
          items,
          { opacity: 0, y: -4 },
          { opacity: 1, y: 0, duration: 0.24, stagger: 0.05 },
          0.08,
        )
      }
    },
    { scope: rootRef, dependencies: [pinned.length, expanded], revertOnUpdate: true },
  )

  if (pinned.length === 0) return null

  if (pinned.length === 1) {
    return (
      <div
        ref={rootRef}
        className="shrink-0 border-b border-primary/15 bg-[linear-gradient(180deg,rgba(51,112,255,0.08),rgba(51,112,255,0.03))] px-3 py-2"
      >
        <PinnedRow conversationId={conversationId} message={pinned[0]!} />
      </div>
    )
  }

  return (
    <div
      ref={rootRef}
      className="shrink-0 border-b border-primary/15 bg-[linear-gradient(180deg,rgba(51,112,255,0.08),rgba(51,112,255,0.03))]"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-xs text-primary transition hover:bg-primary/10"
      >
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/15 bg-background/85 px-2 py-0.5 font-medium shadow-sm">
          <Pin className="size-3 fill-primary" />
          {pinned.length} 条已 pin
        </span>
        <span className="text-muted-foreground/70">注入 agent 长期上下文</span>
        <span className="ml-auto">
          {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
        </span>
      </button>
      {expanded && (
        <div className="flex flex-col gap-1 border-t border-primary/10 px-3 py-2">
          {pinned.map((m) => (
            <PinnedRow key={m.id} conversationId={conversationId} message={m} />
          ))}
        </div>
      )}
    </div>
  )
}

function PinnedRow({
  conversationId,
  message,
}: {
  conversationId: string
  message: MessageRow
}) {
  const agentsMap = useAppStore((s) => s.agents)
  const setPinnedMessageIds = useAppStore((s) => s.setPinnedMessageIds)
  const highlightMessage = useAppStore((s) => s.highlightMessage)
  const [busy, setBusy] = useState(false)

  const agent = message.agentId ? agentsMap[message.agentId] : null
  const speakerName = message.role === 'user' ? '用户' : agent?.name ?? 'Unknown'
  const summary = extractMessageSummary(message.parts)

  const jumpTo = () => {
    const el = document.getElementById(`message-${message.id}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    highlightMessage(message.id)
  }

  const handleUnpin = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (busy) return
    setBusy(true)
    try {
      const result = await toggleMessagePin(message.id, conversationId)
      setPinnedMessageIds(conversationId, result.pinnedMessageIds)
    } catch (err) {
      console.error('[PinnedMessagesBar] unpin failed', err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      data-pin-item
      className={cn(
        'group flex cursor-pointer items-center gap-2 rounded-[18px] border border-transparent bg-background/80 px-2.5 py-2 text-xs shadow-sm transition hover:border-primary/20 hover:bg-primary/10',
      )}
      onClick={jumpTo}
    >
      <div className="flex size-6 shrink-0 items-center justify-center rounded-full border border-primary/15 bg-background/90 shadow-sm">
        <Pin className="size-3 shrink-0 fill-primary text-primary" />
      </div>
      {agent ? (
        <AgentAvatar agent={agent} size="xs" />
      ) : (
        <div className="size-4 shrink-0 rounded-full bg-primary/30" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[10px] font-medium text-muted-foreground">{speakerName}</span>
          <span className="rounded-full border border-border/70 bg-background/85 px-1.5 py-0.5 text-[10px] text-muted-foreground shadow-sm">
            pinned
          </span>
        </div>
        <span className="mt-0.5 block truncate text-muted-foreground/90">{summary}</span>
      </div>
      <button
        type="button"
        onClick={handleUnpin}
        disabled={busy}
        className="shrink-0 rounded-full p-1 text-muted-foreground opacity-0 transition hover:bg-background hover:text-foreground group-hover:opacity-100 disabled:opacity-30"
        title="取消 pin"
      >
        <X className="size-3" />
      </button>
    </div>
  )
}

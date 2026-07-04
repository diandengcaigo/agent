'use client'

import { MessagesSquare } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import { MessageItem } from '@/components/message-item'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { MessageRow } from '@/db/schema'
import { fetchMessages } from '@/lib/api'
import { useAppStore, useMessagesForConversation } from '@/stores/app-store'

const STICKY_BOTTOM_THRESHOLD_PX = 120
const STREAM_SCROLL_THROTTLE_MS = 80

export function MessageList({ conversationId }: { conversationId: string }) {
  const messages = useMessagesForConversation(conversationId)
  const setMessagesForConversation = useAppStore((s) => s.setMessagesForConversation)
  const messageIdsByConv = useAppStore((s) => s.messageIdsByConv[conversationId])
  const rootRef = useRef<HTMLDivElement>(null)

  const viewportRef = useRef<HTMLDivElement>(null)
  const scrollFrameRef = useRef<number | null>(null)
  const scrollTimerRef = useRef<number | null>(null)
  const stickToBottomRef = useRef(true)
  const initialScrolledConvRef = useRef<string | null>(null)
  const lastMessageIdRef = useRef<string | null>(null)
  const lastMessage = messages[messages.length - 1]
  const lastMessageId = lastMessage?.id ?? null
  const lastMessageRole = lastMessage?.role ?? null
  const lastMessageStatus = lastMessage?.status ?? null
  const lastMessagePartCount = lastMessage?.parts.length ?? 0
  const lastMessageContentLength = getMessageContentLength(lastMessage)
  const hasMessages = messages.length > 0

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const last = root.querySelector<HTMLElement>('[data-message-item]:last-of-type')
      if (!last) {
        const emptyCard = root.querySelector<HTMLElement>('[data-empty-conversation]')
        if (!emptyCard) return

        const icon = emptyCard.querySelector<HTMLElement>('[data-empty-icon]')
        const tl = gsap.timeline({ defaults: { ease: 'back.out(1.3)' } })
        tl.fromTo(
          emptyCard,
          { opacity: 0, y: 14, scale: 0.97, filter: 'blur(6px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.5, ease: 'power3.out' },
          0,
        )
        if (icon) {
          tl.fromTo(icon, { opacity: 0, scale: 0.85, rotate: -5 }, { opacity: 1, scale: 1, rotate: 0, duration: 0.35, ease: 'back.out(1.7)' }, 0.08)
        }
        return
      }

      gsap.fromTo(
        last,
        { opacity: 0, y: 12, scale: 0.97, filter: 'blur(4px)' },
        { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.4, ease: 'back.out(1.3)' },
      )
    },
    { scope: rootRef, dependencies: [conversationId, messages.length], revertOnUpdate: true },
  )

  const cancelScheduledScroll = useCallback(() => {
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current)
      scrollTimerRef.current = null
    }
    if (scrollFrameRef.current !== null) {
      window.cancelAnimationFrame(scrollFrameRef.current)
      scrollFrameRef.current = null
    }
  }, [])

  const scheduleScrollToBottom = useCallback(
    (force = false) => {
      if (!force && !stickToBottomRef.current) return
      if (force) cancelScheduledScroll()
      if (scrollTimerRef.current !== null || scrollFrameRef.current !== null) return

      const delay = force ? 0 : STREAM_SCROLL_THROTTLE_MS
      scrollTimerRef.current = window.setTimeout(() => {
        scrollTimerRef.current = null
        scrollFrameRef.current = window.requestAnimationFrame(() => {
          scrollFrameRef.current = null
          const viewport = viewportRef.current
          if (!viewport) return

          viewport.scrollTop = viewport.scrollHeight
          stickToBottomRef.current = true
        })
      }, delay)
    },
    [cancelScheduledScroll],
  )

  useLayoutEffect(() => {
    stickToBottomRef.current = true
    initialScrolledConvRef.current = null
    lastMessageIdRef.current = null
    cancelScheduledScroll()
    return cancelScheduledScroll
  }, [cancelScheduledScroll, conversationId])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const updateStickiness = () => {
      stickToBottomRef.current = isNearBottom(viewport)
    }

    viewport.addEventListener('scroll', updateStickiness, { passive: true })
    updateStickiness()
    return () => {
      viewport.removeEventListener('scroll', updateStickiness)
    }
  }, [conversationId, hasMessages])

  useEffect(() => {
    if (messageIdsByConv) return
    let cancelled = false
    fetchMessages(conversationId)
      .then((list) => {
        if (!cancelled) setMessagesForConversation(conversationId, list)
      })
      .catch((err) => {
        console.error('[MessageList] fetch failed', err)
      })
    return () => {
      cancelled = true
    }
  }, [conversationId, messageIdsByConv, setMessagesForConversation])

  useLayoutEffect(() => {
    if (messages.length === 0) return

    const needsInitialScroll = initialScrolledConvRef.current !== conversationId
    const previousLastMessageId = lastMessageIdRef.current
    const isNewUserMessage =
      lastMessageRole === 'user' &&
      previousLastMessageId !== null &&
      previousLastMessageId !== lastMessageId

    if (needsInitialScroll) {
      initialScrolledConvRef.current = conversationId
      scheduleScrollToBottom(true)
    } else if (isNewUserMessage) {
      scheduleScrollToBottom(true)
    } else {
      scheduleScrollToBottom()
    }

    lastMessageIdRef.current = lastMessageId
  }, [
    conversationId,
    lastMessageContentLength,
    lastMessageId,
    lastMessagePartCount,
    lastMessageRole,
    lastMessageStatus,
    messages.length,
    scheduleScrollToBottom,
  ])

  if (messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-3 md:p-4">
        <div
          data-empty-conversation
          className="surface-panel-strong relative mx-auto max-w-[24rem] overflow-hidden rounded-[34px] border border-border/70 px-5 py-6 text-center shadow-sm"
        >
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(51,112,255,0.08),transparent_26%),radial-gradient(circle_at_82%_20%,rgba(94,210,255,0.06),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.3),transparent_18%,transparent_84%,rgba(15,23,42,0.02))] dark:bg-[radial-gradient(circle_at_18%_18%,rgba(51,112,255,0.16),transparent_26%),radial-gradient(circle_at_82%_20%,rgba(94,210,255,0.12),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.03),transparent_18%,transparent_84%,rgba(0,0,0,0.1))]" />
          <div className="relative">
            <div data-empty-icon className="mx-auto flex size-12 items-center justify-center rounded-[1.2rem] border border-border/70 bg-background/90 shadow-sm">
              <MessagesSquare className="size-5 text-muted-foreground" />
            </div>
            <div className="mt-3 text-sm font-semibold tracking-tight">先选会话，再开始协作</div>
            <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-muted-foreground">
              从左侧选择一个已有会话，或新建一个对话，然后发送消息开始协作。
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <ScrollArea className="min-h-0 flex-1" viewportRef={viewportRef}>
      <div ref={rootRef} className="relative">
        <div className="pointer-events-none sticky top-0 z-10 h-5 bg-gradient-to-b from-background/95 to-transparent" />
        <div className="px-4 py-4">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
            {messages.map((m) => (
              <MessageItem key={m.id} message={m} />
            ))}
          </div>
        </div>
        <div className="pointer-events-none sticky bottom-0 z-10 h-5 bg-gradient-to-t from-background/95 to-transparent" />
      </div>
    </ScrollArea>
  )
}

function isNearBottom(el: HTMLElement): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= STICKY_BOTTOM_THRESHOLD_PX
}

function getMessageContentLength(message: MessageRow | undefined): number {
  if (!message) return 0
  let length = 0
  for (const part of message.parts) {
    switch (part.type) {
      case 'text':
      case 'thinking':
      case 'code':
        length += part.content.length
        break
      default:
        break
    }
  }
  return length
}

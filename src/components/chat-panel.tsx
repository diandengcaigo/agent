'use client'

import { AlertTriangle, FilePenLine, FolderOpen, FolderTree, Layers, Menu, MessagesSquare, UserPlus, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import { AddAgentDialog } from '@/components/add-agent-dialog'
import { AgentInfoPopover } from '@/components/agent-info-popover'
import { AttentionBudgetSummary } from '@/components/attention-budget'
import { AskUserQuestionDialog } from '@/components/ask-user-question-dialog'
import { ArtifactLibrary } from '@/components/artifact-library'
import { ConversationOutline } from '@/components/conversation-outline'
import { FileLibraryDialog } from '@/components/file-library-dialog'
import { FileTab } from '@/components/file-tab'
import { PendingWriteDiffTab } from '@/components/pending-write-diff-tab'
import { PendingHandoffCard } from '@/components/pending-handoff-card'
import { PendingBashCommandsPanel } from '@/components/pending-bash-commands-panel'
import { PendingMcpToolApprovalsPanel } from '@/components/pending-mcp-tool-approvals-panel'
import { PendingWritesPanel } from '@/components/pending-writes-panel'
import { diffTabPendingId, isDiffTabId } from '@/components/pending-writes-panel'
import { PinnedMessagesBar } from '@/components/pinned-messages-bar'
import { TaskEventCard } from '@/components/task-event-card'
import {
  describeTaskEventForAudit,
  groupTaskEventsByAgentForAudit,
  groupTaskEventsForAudit,
} from '@/components/task-event-audit'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { MessageInput } from '@/components/message-input'
import { MessageList } from '@/components/message-list'
import { UsageBadge } from '@/components/usage-badge'
import type { AgentRow } from '@/db/schema'
import { fetchPendingDispatchPlans } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { PendingHandoff, TaskEvent } from '@/shared/types'
import {
  useActiveConversation,
  useActiveTab,
  useAppStore,
  useOpenFiles,
  usePendingHandoffs,
  usePendingWrites,
  useTaskEventsForConversation,
} from '@/stores/app-store'

gsap.registerPlugin(useGSAP)

export function ChatPanel() {
  const panelRef = useRef<HTMLElement>(null)
  const landingRef = useRef<HTMLDivElement>(null)
  const contextRailRef = useRef<HTMLDivElement>(null)
  const previousConversationIdRef = useRef<string | null>(null)
  const switchingTimerRef = useRef<number | null>(null)
  const conv = useActiveConversation()
  const agents = useAppStore((s) => s.agents)
  const streamConnected = useAppStore((s) => s.streamConnected)
  const conversationCount = useAppStore((s) => Object.keys(s.conversations).length)
  const fileExplorerOpen = useAppStore((s) => s.fileExplorerOpen)
  const previewArtifactId = useAppStore((s) => s.previewArtifactId)
  const setFileExplorerOpen = useAppStore((s) => s.setFileExplorerOpen)
  const closeFile = useAppStore((s) => s.closeFile)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const setMobileSidebarOpen = useAppStore((s) => s.setMobileSidebarOpen)
  const setPendingDispatchPlansForConversation = useAppStore(
    (s) => s.setPendingDispatchPlansForConversation,
  )
  const applyEvent = useAppStore((s) => s.applyEvent)
  const [addOpen, setAddOpen] = useState(false)
  const [filesOpen, setFilesOpen] = useState(false)
  const [artifactsOpen, setArtifactsOpen] = useState(false)
  const [switchingConversation, setSwitchingConversation] = useState(false)

  const openFiles = useOpenFiles(conv?.id ?? '')
  const activeTab = useActiveTab(conv?.id ?? '')
  const pendingWrites = usePendingWrites(conv?.id ?? null)
  const pendingHandoffs = usePendingHandoffs(conv?.id ?? null)
  const taskEvents = useTaskEventsForConversation(conv?.id ?? null)
  const pendingById = useMemo(
    () => new Map(pendingWrites.map((p) => [p.id, p])),
    [pendingWrites],
  )
  const contextRailItems = useMemo(() => {
    if (!conv) return []

    const workspaceLabel =
      conv.workspaceMode === 'local'
        ? 'Local workspace'
        : 'Sandbox workspace'

    return [
      {
        label: 'Stream',
        value: streamConnected ? 'Live' : 'Idle',
        tone: streamConnected ? 'emerald' : 'amber',
        detail: streamConnected ? 'SSE ready' : 'Waiting for transport',
      },
      {
        label: 'Workspace',
        value: workspaceLabel,
        tone: 'slate',
        detail: conv.workspaceBoundPath ? conv.workspaceBoundPath : 'No bound path',
      },
      {
        label: 'Files',
        value: `${openFiles.length}`,
        tone: openFiles.length > 0 ? 'blue' : 'slate',
        detail: openFiles.length > 0 ? 'Tabs open' : 'No file tabs',
      },
      {
        label: 'Writes',
        value: `${pendingWrites.length}`,
        tone: pendingWrites.length > 0 ? 'amber' : 'slate',
        detail: pendingWrites.length > 0 ? 'Pending changes' : 'All writes settled',
      },
      {
        label: 'Handoffs',
        value: `${pendingHandoffs.length}`,
        tone: pendingHandoffs.length > 0 ? 'blue' : 'slate',
        detail: pendingHandoffs.length > 0 ? 'Waiting on approvals' : 'No handoffs queued',
      },
      {
        label: 'Audit',
        value: `${taskEvents.length}`,
        tone: taskEvents.length > 0 ? 'violet' : 'slate',
        detail: taskEvents.length > 0 ? 'Task events tracked' : 'No task events',
      },
    ]
  }, [
    conv,
    openFiles.length,
    pendingHandoffs.length,
    pendingWrites.length,
    streamConnected,
    taskEvents.length,
  ])

  useGSAP(
    () => {
      const root = panelRef.current
      const rail = contextRailRef.current
      if (!root || !rail) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const chips = rail.querySelectorAll<HTMLElement>('[data-chat-chip]')
      gsap.fromTo(
        chips,
        { opacity: 0, y: 8, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: 'power2.out', stagger: 0.04 },
      )
    },
    {
      scope: panelRef,
      dependencies: [
        conv?.id,
        contextRailItems.length,
        openFiles.length,
        pendingHandoffs.length,
        pendingWrites.length,
        streamConnected,
        taskEvents.length,
      ],
      revertOnUpdate: true,
    },
  )

  useEffect(() => {
    const nextId = conv?.id ?? null
    const prevId = previousConversationIdRef.current
    previousConversationIdRef.current = nextId

    if (!prevId || prevId === nextId) return
    setSwitchingConversation(true)
    if (switchingTimerRef.current) window.clearTimeout(switchingTimerRef.current)
    switchingTimerRef.current = window.setTimeout(() => {
      setSwitchingConversation(false)
      switchingTimerRef.current = null
    }, 260)

    return () => {
      if (switchingTimerRef.current) {
        window.clearTimeout(switchingTimerRef.current)
        switchingTimerRef.current = null
      }
    }
  }, [conv?.id])

  useGSAP(
    () => {
      const root = panelRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const activeTab = root.querySelector<HTMLElement>('[data-tab-active="true"]')
      if (!activeTab) return

      gsap.fromTo(
        activeTab,
        { scale: 0.96, y: 2 },
        { scale: 1, y: 0, duration: 0.28, ease: 'back.out(1.7)' },
      )
    },
    {
      scope: panelRef,
      dependencies: [activeTab, conv?.id],
      revertOnUpdate: true,
    },
  )

  useGSAP(
    () => {
      const root = landingRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const heroBadge = root.querySelector<HTMLElement>('[data-home-hero]')
      const rails = root.querySelectorAll<HTMLElement>('[data-home-rail]')
      const heroIcon = root.querySelector<HTMLElement>('[data-home-icon]')
      const heroTitle = root.querySelector<HTMLElement>('[data-home-title]')
      const heroCopy = root.querySelector<HTMLElement>('[data-home-copy]')
      const cards = root.querySelectorAll<HTMLElement>('[data-home-card]')
      const panels = root.querySelectorAll<HTMLElement>('[data-home-panel]')
      const footerCards = root.querySelectorAll<HTMLElement>('[data-home-footer]')
      const pulse = root.querySelector<HTMLElement>('[data-home-pulse]')
      const tl = gsap.timeline({ defaults: { ease: 'power2.out' } })

      if (heroBadge) {
        tl.fromTo(heroBadge, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.22 })
      }
      if (rails.length > 0) {
        tl.fromTo(rails, { opacity: 0, y: 10, scale: 0.985 }, { opacity: 1, y: 0, scale: 1, duration: 0.26, stagger: 0.05 }, 0.02)
      }
      if (heroIcon) {
        tl.fromTo(heroIcon, { opacity: 0, y: 10, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.28 }, '<0.05')
      }
      if (heroTitle) {
        tl.fromTo(heroTitle, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.34 }, '<0.04')
      }
      if (heroCopy) {
        tl.fromTo(heroCopy, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3 }, '<0.04')
      }
      if (cards.length > 0) {
        tl.fromTo(cards, { opacity: 0, y: 12, scale: 0.985 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, stagger: 0.05 }, '<0.05')
      }
      if (panels.length > 0) {
        tl.fromTo(panels, { opacity: 0, y: 14, scale: 0.985 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, stagger: 0.08 }, '<0.08')
      }
      if (footerCards.length > 0) {
        tl.fromTo(footerCards, { opacity: 0, y: 12, scale: 0.99 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, stagger: 0.06 }, '<0.05')
      }

      if (heroIcon) {
        gsap.to(heroIcon, {
          y: -3,
          rotation: 1.5,
          duration: 3.8,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        })
      }

      if (pulse) {
        gsap.to(pulse, {
          y: -2,
          duration: 5.4,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        })
      }

      if (cards.length > 0) {
        gsap.to(cards, {
          y: -4,
          duration: 4.8,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          stagger: 0.08,
          delay: 0.2,
        })
      }

      if (panels.length > 0) {
        gsap.to(panels, {
          y: -2,
          duration: 5.8,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          stagger: 0.1,
          delay: 0.3,
        })
      }

      if (footerCards.length > 0) {
        gsap.to(footerCards, {
          y: -3,
          duration: 5.2,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          stagger: 0.08,
          delay: 0.28,
        })
      }

    },
    {
      scope: landingRef,
      dependencies: [conv?.id, conversationCount, streamConnected, Object.keys(agents).length],
      revertOnUpdate: true,
    },
  )

  // Pending 被 resolve（其他客户端 / SSE 移除）后，关闭对应的 diff tab —— 即使该 tab 当前在后台
  useEffect(() => {
    if (!conv) return
    for (const tabId of openFiles) {
      if (isDiffTabId(tabId) && !pendingById.has(diffTabPendingId(tabId))) {
        closeFile(conv.id, tabId)
      }
    }
  }, [conv, openFiles, pendingById, closeFile])

  useEffect(() => {
    if (!conv) return
    let cancelled = false
    fetchPendingDispatchPlans(conv.id)
      .then((list) => {
        if (!cancelled) setPendingDispatchPlansForConversation(conv.id, list)
      })
      .catch((err) => {
        console.warn('[ChatPanel] fetch pending dispatch plans failed', err)
      })
    return () => {
      cancelled = true
    }
  }, [conv, setPendingDispatchPlansForConversation])

  useEffect(() => {
    if (!conv) return
    let cancelled = false

    fetch(`/api/conversations/${conv.id}/pending-handoffs`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { pendingHandoffs?: PendingHandoff[] }) => {
        if (cancelled) return
        for (const handoff of data.pendingHandoffs ?? []) {
          applyEvent({
            type: 'handoff.pending',
            conversationId: conv.id,
            timestamp: Date.now(),
            pendingHandoff: handoff,
          })
        }
      })
      .catch((err) => {
        console.warn('[ChatPanel] fetch pending handoffs failed', err)
      })

    fetch(`/api/conversations/${conv.id}/task-events`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { taskEvents?: TaskEvent[] }) => {
        if (cancelled) return
        for (const event of data.taskEvents ?? []) {
          applyEvent({
            type: 'task.event',
            conversationId: conv.id,
            timestamp: Date.now(),
            event,
          })
        }
      })
      .catch((err) => {
        console.warn('[ChatPanel] fetch task events failed', err)
      })

    return () => {
      cancelled = true
    }
  }, [conv, applyEvent])

  if (!conv) {
    return (
      <main className="flex min-w-0 flex-1 items-stretch overflow-y-auto bg-background/40 px-3 py-3">
        <section
          ref={landingRef}
          className="surface-panel-strong relative flex min-h-full w-full flex-1 flex-col overflow-hidden rounded-[32px] p-4 md:p-5"
        >
          <div className="pointer-events-none absolute inset-0 opacity-80">
            <div className="absolute -left-16 top-12 size-48 rounded-full bg-sky-500/10 blur-3xl" />
            <div className="absolute right-0 top-0 size-56 rounded-full bg-violet-500/10 blur-3xl" />
            <div className="absolute bottom-0 left-1/3 size-64 rounded-full bg-emerald-500/10 blur-3xl" />
          </div>
          <div className="relative flex flex-col gap-3">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <div
                data-home-rail
                className="surface-panel-soft rounded-[22px] px-3 py-2.5 shadow-sm sm:col-span-2 xl:col-span-2"
              >
                <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Current state</div>
                <div className="mt-1 text-sm font-medium">No conversation selected</div>
                <div className="mt-0.5 text-xs text-muted-foreground">从左侧继续，或新建一个入口。</div>
              </div>
              <div
                data-home-rail
                className="surface-panel-soft rounded-[22px] px-3 py-2.5 shadow-sm"
              >
                <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Entry</div>
                <div className="mt-1 text-sm font-medium">Sidebar first</div>
                <div className="mt-0.5 text-xs text-muted-foreground">选会话、开新对话、继续上下文。</div>
              </div>
              <div
                data-home-rail
                className="surface-panel-soft rounded-[22px] px-3 py-2.5 shadow-sm"
              >
                <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Next route</div>
                <div className="mt-1 text-sm font-medium">Management / Audit</div>
                <div className="mt-0.5 text-xs text-muted-foreground">需要时直接回到控制台与证据台。</div>
              </div>
            </div>

            <div className="grid gap-5 xl:grid-cols-[1.28fr_0.72fr] xl:items-start">
            <div className="space-y-6">
              <div
                data-home-hero
                className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.24em] text-primary shadow-sm"
              >
                Workspace entrance
              </div>
              <div data-home-icon className="flex size-20 items-center justify-center rounded-[1.6rem] border border-border/70 bg-background/80 shadow-sm">
                <MessagesSquare suppressHydrationWarning className="size-9 text-muted-foreground" />
              </div>
              <div className="space-y-2">
                <h2 data-home-title className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl xl:text-5xl">
                  先选会话，再开始协作
                </h2>
                <p data-home-copy className="max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                  首页只负责定向：从左侧继续已有上下文，或新建一个任务入口，再把文件、产物和写入送进同一条工作流。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setMobileSidebarOpen(true)} className="rounded-full px-4 md:hidden">
                  打开会话列表
                </Button>
                <Badge variant="outline" className="surface-panel-soft rounded-full px-3.5 py-1.5 text-[11px]">
                  {conversationCount} 个会话
                </Badge>
                <Badge variant="outline" className="surface-panel-soft rounded-full px-3.5 py-1.5 text-[11px]">
                  {Object.keys(agents).length} 个 Agent
                </Badge>
                <Badge
                  variant={streamConnected ? 'default' : 'outline'}
                  className="surface-panel-soft rounded-full px-3.5 py-1.5 text-[11px]"
                >
                  {streamConnected ? '流已连接' : '流未连接'}
                </Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <LinkCard
                  dataHomeCard
                  href="/management"
                  title="管理中心"
                  description="查看项目健康、自动化、通知和运行态。"
                />
                <button
                  data-home-card
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="surface-panel-soft rounded-[26px] px-5 py-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:bg-primary/5"
                >
                  <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Launch</div>
                  <div className="mt-1 text-base font-medium">打开会话列表</div>
                  <div className="mt-1 text-sm leading-6 text-muted-foreground">
                    先从左侧选择一个已有会话，或者新建一个开始协作。
                  </div>
                </button>
              </div>

            </div>
            <div className="grid gap-3 xl:grid-cols-2">
              <div data-home-panel className="surface-panel-strong rounded-[28px] p-4 xl:col-span-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">What happens here</div>
                    <div className="mt-1 text-sm font-medium">Start guide</div>
                  </div>
                  <div className="surface-panel-soft rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    4 steps
                  </div>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="surface-panel rounded-[20px] px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2">
                      <div className="flex size-6 items-center justify-center rounded-full bg-sky-500/12 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                        1
                      </div>
                      <div className="text-sm font-medium">Pick a conversation</div>
                    </div>
                    <div className="mt-1 text-xs leading-5 text-muted-foreground">从左侧继续已有上下文，或者新建一个全新的协作入口。</div>
                  </div>
                  <div className="surface-panel rounded-[20px] px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2">
                      <div className="flex size-6 items-center justify-center rounded-full bg-violet-500/12 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                        2
                      </div>
                      <div className="text-sm font-medium">Attach files or artifacts</div>
                    </div>
                    <div className="mt-1 text-xs leading-5 text-muted-foreground">把文件树、预览和产物放在同一工作流里，不再分散跳转。</div>
                  </div>
                  <div className="surface-panel rounded-[20px] px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2">
                      <div className="flex size-6 items-center justify-center rounded-full bg-emerald-500/12 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        3
                      </div>
                      <div className="text-sm font-medium">Route to agents</div>
                    </div>
                    <div className="mt-1 text-xs leading-5 text-muted-foreground">选择 Agent、群聊或审批流，让协作保持明确的责任边界。</div>
                  </div>
                  <div className="surface-panel rounded-[20px] px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2">
                      <div className="flex size-6 items-center justify-center rounded-full bg-amber-500/12 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        4
                      </div>
                      <div className="text-sm font-medium">Send with intent</div>
                    </div>
                    <div className="mt-1 text-xs leading-5 text-muted-foreground">把消息、命令和写入当成操作台任务，而不是普通聊天输入。</div>
                  </div>
                </div>
              </div>
              <div data-home-pulse data-home-panel className="surface-panel-strong rounded-[28px] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workspace pulse</div>
                    <div className="mt-1 text-sm font-medium">Ready to start</div>
                  </div>
                  <div className={cn(
                    'rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-[0.16em]',
                    streamConnected
                      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                  )}>
                    {streamConnected ? 'stream live' : 'stream idle'}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div className="surface-panel-soft rounded-[20px] px-3 py-2 shadow-sm">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Chats</div>
                    <div className="mt-1 text-sm font-semibold tabular-nums">{conversationCount}</div>
                  </div>
                  <div className="surface-panel-soft rounded-[20px] px-3 py-2 shadow-sm">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Agents</div>
                    <div className="mt-1 text-sm font-semibold tabular-nums">{Object.keys(agents).length}</div>
                  </div>
                  <div className="surface-panel-soft rounded-[20px] px-3 py-2 shadow-sm">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Mode</div>
                    <div className="mt-1 text-sm font-semibold tabular-nums">Chat</div>
                  </div>
                </div>
                <div className="mt-3 grid gap-1.5">
                  <div className="h-2 rounded-full bg-muted/60">
                    <div className="h-2 w-[72%] rounded-full bg-gradient-to-r from-sky-400 to-blue-500" />
                  </div>
                  <div className="h-2 rounded-full bg-muted/60">
                    <div className="h-2 w-[48%] rounded-full bg-gradient-to-r from-emerald-400 to-teal-500" />
                  </div>
                  <div className="h-2 rounded-full bg-muted/60">
                    <div className="h-2 w-[84%] rounded-full bg-gradient-to-r from-violet-400 to-indigo-500" />
                  </div>
                </div>
              </div>
              <div data-home-footer className="surface-panel-soft rounded-[28px] px-4 py-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Next action</div>
                <div className="mt-1 text-sm font-medium">在左侧点「+ 新建对话」或选择一个已有会话继续。</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setMobileSidebarOpen(true)} className="rounded-full md:hidden">
                    打开会话列表
                  </Button>
                  <Link
                    href="/management"
                    className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    进入管理中心
                  </Link>
                </div>
              </div>
            </div>
            </div>

          </div>
        </section>
      </main>
    )
  }

  const participantAgents = conv.agentIds.map((id) => agents[id]).filter(Boolean)

  return (
    <main
      ref={panelRef}
      data-motion-surface="chat"
      className="relative isolate flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background/55 backdrop-blur-xl pb-16 md:pb-0"
    >
      {switchingConversation && (
        <div className="pointer-events-none absolute inset-0 z-40 bg-background/45 backdrop-blur-[1px]">
          <div className="absolute inset-x-8 top-4 h-16 rounded-[24px] border border-border/70 bg-background/80 shadow-sm" />
          <div className="absolute left-8 right-8 top-24 grid gap-3 md:grid-cols-[1.1fr_0.9fr]">
            <div className="h-[300px] rounded-[28px] border border-border/70 bg-background/75 shadow-sm" />
            <div className="h-[300px] rounded-[28px] border border-border/70 bg-background/75 shadow-sm" />
          </div>
          <div className="absolute inset-x-8 bottom-4 h-40 rounded-[32px] border border-border/70 bg-background/80 shadow-sm" />
        </div>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(51,112,255,0.07),transparent_26%),radial-gradient(circle_at_82%_18%,rgba(94,210,255,0.06),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.32),transparent_16%,transparent_84%,rgba(15,23,42,0.03))] dark:bg-[radial-gradient(circle_at_18%_12%,rgba(51,112,255,0.16),transparent_26%),radial-gradient(circle_at_82%_18%,rgba(94,210,255,0.12),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.02),transparent_16%,transparent_84%,rgba(0,0,0,0.14))]"
      />
      <header className="surface-panel flex shrink-0 items-center gap-3 overflow-hidden border-b border-border/70 px-3 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          {/* 移动端汉堡按钮：打开 sidebar 抽屉 */}
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setMobileSidebarOpen(true)}
            title="打开会话列表"
            className="md:hidden"
          >
            <Menu className="size-4" />
          </Button>
          <ParticipantStack agents={participantAgents} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="min-w-0 truncate text-sm font-medium">{conv.title}</span>
              {conv.workspaceMode === 'local' && conv.workspaceBoundPath && (
                <span
                  title={`本地工作目录：${conv.workspaceBoundPath}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  <AlertTriangle className="size-2.5" />
                  本地
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span>{conv.mode === 'single' ? '单聊' : '群聊'}</span>
              <span>·</span>
              <span>{participantAgents.length} 位 Agent</span>
              {conv.workspaceBoundPath && (
                <>
                  <span>·</span>
                  <span className="max-w-[28rem] truncate" title={conv.workspaceBoundPath}>
                    {conv.workspaceBoundPath}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="surface-panel-soft flex min-w-0 max-w-full shrink-0 items-center gap-1 overflow-x-auto overscroll-contain rounded-full border border-border/70 px-1.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:max-w-[65%]">
          {/* 右侧面板切换（文件树 / 产物预览，互斥）。点同一个再关掉。 */}
          <Button
            size="icon-sm"
            variant={fileExplorerOpen ? 'default' : 'ghost'}
            onClick={() => setFileExplorerOpen(!fileExplorerOpen)}
            title={fileExplorerOpen ? '关闭文件树' : '打开文件树'}
          >
            <FolderTree className="size-4" />
          </Button>
          <Button
            size="icon-sm"
            variant={artifactsOpen || previewArtifactId ? 'default' : 'ghost'}
            onClick={() => setArtifactsOpen((open) => !open)}
            title="本会话产物库"
          >
            <Layers className="size-4" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setFilesOpen(true)}
            title="会话文件库"
          >
            <FolderOpen className="size-4" />
          </Button>
          <ConversationOutline conversationId={conv.id} />
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setAddOpen(true)}
            title="添加 Agent"
          >
            <UserPlus className="size-4" />
          </Button>
          <UsageBadge conversationId={conv.id} />
          <Link
            href="/audit"
            className="surface-panel-soft hidden shrink-0 items-center rounded-full border border-border/70 px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:text-foreground lg:inline-flex"
            title="打开审计"
          >
            Audit
          </Link>
          <Link
            href="/management"
            className="surface-panel-soft hidden shrink-0 items-center rounded-full border border-border/70 px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:text-foreground lg:inline-flex"
            title="打开管理"
          >
            Management
          </Link>
          <Badge variant={streamConnected ? 'default' : 'outline'} className="gap-1 px-1.5 text-[11px]">
            <span
              className={`size-1.5 rounded-full ${streamConnected ? 'bg-green-500' : 'bg-zinc-400'}`}
            />
            {streamConnected ? '已连接' : '断开'}
          </Badge>
        </div>
      </header>
      <div
        ref={contextRailRef}
        className="surface-panel-soft flex shrink-0 flex-wrap items-stretch gap-1.5 border-b border-border/70 px-2.5 py-1.5"
      >
        {contextRailItems.map((item) => (
          <div
            key={item.label}
            data-chat-chip="true"
            className={cn(
              'inline-flex min-w-[122px] flex-1 flex-col rounded-2xl border px-2.5 py-1.5 text-[10px] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md',
              item.tone === 'emerald' &&
                'border-emerald-200/70 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200',
              item.tone === 'amber' &&
                'border-amber-200/70 bg-amber-50/80 text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200',
              item.tone === 'blue' &&
                'border-sky-200/70 bg-sky-50/80 text-sky-900 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-200',
              item.tone === 'violet' &&
                'border-violet-200/70 bg-violet-50/80 text-violet-900 dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-200',
              item.tone === 'slate' &&
                'border-border/70 bg-background/80 text-foreground',
            )}
          >
            <div className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
              {item.label}
            </div>
            <div className="mt-1 truncate text-[13px] font-medium leading-5">{item.value}</div>
            <div className="mt-0.5 truncate text-[9px] leading-4 text-muted-foreground">
              {item.detail}
            </div>
          </div>
        ))}
      </div>
      <div className="border-b border-border/70 bg-background/20 px-3 py-2">
        <AttentionBudgetSummary conversationId={conv.id} />
      </div>

      {/* Tab bar：仅在有打开的文件 / diff 时显示（避免单 chat tab 时浪费空间） */}
      {openFiles.length > 0 && (
      <div className="surface-panel-soft flex shrink-0 items-center gap-1 overflow-x-auto border-b border-border/70 px-2 py-1 text-xs">
        <TabButton
            label="对话"
            active={activeTab === 'chat'}
            onClick={() => setActiveTab(conv.id, 'chat')}
          />
          {openFiles.map((tabId) => {
            if (isDiffTabId(tabId)) {
              const pw = pendingById.get(diffTabPendingId(tabId))
              const name = pw ? pw.path.split('/').pop() ?? pw.path : '已处理'
              return (
                <TabButton
                  key={tabId}
                  label={`diff: ${name}`}
                  tooltip={pw?.path}
                  icon={<FilePenLine className="size-3 text-[#3370FF]" />}
                  active={activeTab === tabId}
                  onClick={() => setActiveTab(conv.id, tabId)}
                  onClose={() => closeFile(conv.id, tabId)}
                  highlight
                />
              )
            }
            return (
              <TabButton
                key={tabId}
                label={tabId.split('/').pop() ?? tabId}
                tooltip={tabId}
                active={activeTab === tabId}
                onClick={() => setActiveTab(conv.id, tabId)}
                onClose={() => closeFile(conv.id, tabId)}
              />
            )
          })}
        </div>
      )}

      {/* 主体：chat / file tab / pending diff tab */}
      {activeTab === 'chat' || !openFiles.includes(activeTab) ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <PinnedMessagesBar conversationId={conv.id} />
            <MessageList conversationId={conv.id} />
            <div className="grid gap-3 px-3 pb-2 pt-1">
              <PendingBashCommandsPanel conversationId={conv.id} />
              <PendingMcpToolApprovalsPanel conversationId={conv.id} />
              <PendingWritesPanel conversationId={conv.id} />
            </div>
            <NativeHandoffPanel
              conversationId={conv.id}
              agents={participantAgents}
              pendingHandoffs={pendingHandoffs}
              taskEvents={taskEvents}
              onResolved={(pendingId, status) =>
                applyEvent({
                  type: 'handoff.resolved',
                  conversationId: conv.id,
                  pendingId,
                  status,
                  timestamp: Date.now(),
                })
              }
            />
          </div>
          <div className="shrink-0 px-3 pb-3 pt-2">
            <MessageInput conversationId={conv.id} />
          </div>
        </div>
      ) : isDiffTabId(activeTab) ? (
        <PendingWriteDiffTab conversationId={conv.id} pendingId={diffTabPendingId(activeTab)} />
      ) : (
        <FileTab conversationId={conv.id} relPath={activeTab} />
      )}

      <AddAgentDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        conversationId={conv.id}
        existingAgentIds={conv.agentIds}
      />

      <FileLibraryDialog
        open={filesOpen}
        onOpenChange={setFilesOpen}
        conversationId={conv.id}
      />

      <Dialog open={artifactsOpen} onOpenChange={setArtifactsOpen}>
        <DialogContent className="grid max-h-[min(680px,calc(100vh-2rem))] max-w-md grid-rows-[auto_minmax(0,1fr)] overflow-hidden p-0">
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Layers className="size-4 text-muted-foreground" />
              会话产物
            </DialogTitle>
            <DialogDescription className="truncate text-xs" title={conv.title}>
              {conv.title}
            </DialogDescription>
          </DialogHeader>
          <ArtifactLibrary conversationId={conv.id} showConversationTitle={false} />
        </DialogContent>
      </Dialog>

      <AskUserQuestionDialog conversationId={conv.id} />
    </main>
  )
}

function ParticipantStack({ agents }: { agents: AgentRow[] }) {
  const visibleAgents = agents.slice(0, 3)
  const hiddenAgents = agents.slice(3)
  const title = agents.map((agent) => agent.name).join(' / ')

  return (
    <div className="flex shrink-0 -space-x-2 overflow-hidden pr-1" title={title}>
      {visibleAgents.map((agent) => (
        <AgentInfoPopover
          key={agent.id}
          agent={agent}
          size="sm"
          avatarClassName="border-2 border-background"
        />
      ))}
      {hiddenAgents.length > 0 && (
        <div
          className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-background bg-muted text-[11px] font-semibold text-muted-foreground"
          title={hiddenAgents.map((agent) => agent.name).join(' / ')}
        >
          +{hiddenAgents.length}
        </div>
      )}
    </div>
  )
}

function NativeHandoffPanel({
  conversationId,
  agents,
  pendingHandoffs,
  taskEvents,
  onResolved,
}: {
  conversationId: string
  agents: AgentRow[]
  pendingHandoffs: PendingHandoff[]
  taskEvents: TaskEvent[]
  onResolved: (pendingId: string, status: 'approved' | 'rejected' | 'dispatched') => void
}) {
  const eventGroups = groupTaskEventsForAudit(taskEvents)
  const agentGroups = groupTaskEventsByAgentForAudit(taskEvents)
  if (pendingHandoffs.length === 0 && eventGroups.length === 0) return null

  return (
    <div className="surface-panel-soft shrink-0 space-y-2 border-t border-border/70 px-4 py-2.5 shadow-sm">
      {pendingHandoffs.map((handoff) => (
        <PendingHandoffCard
          key={handoff.id}
          conversationId={conversationId}
          handoff={handoff}
          agents={agents.map((agent) => ({ id: agent.id, name: agent.name }))}
          onResolved={onResolved}
        />
      ))}
      {eventGroups.length > 0 && (
        <details className="group rounded-[20px] border border-border/70 bg-background/75 px-3 py-2 shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="font-medium text-foreground">Task event audit timeline</div>
            <div className="flex items-center gap-2">
              <span>
                {taskEvents.length} events · {eventGroups.length} task{eventGroups.length === 1 ? '' : 's'}
              </span>
              <span className="text-[10px] uppercase tracking-[0.16em]">展开</span>
            </div>
          </summary>
          <div className="mt-3 space-y-2">
            {agentGroups.length > 0 && (
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {agentGroups.map((group) => {
                  const latest = describeTaskEventForAudit(group.latestEvent)
                  const agentName = agents.find((agent) => agent.id === group.agentId)?.name ?? group.agentId
                  return (
                    <div
                      key={group.agentId}
                      className="rounded-[16px] border border-border/70 bg-background/80 px-2 py-1 text-muted-foreground shadow-sm"
                      title={`${agentName}: ${latest.title}`}
                    >
                      <span className="font-medium text-foreground">{agentName}</span>
                      <span> · {group.taskIds.length} task{group.taskIds.length === 1 ? '' : 's'}</span>
                      <span> · {group.eventCount} event{group.eventCount === 1 ? '' : 's'}</span>
                      <span> · latest {latest.title}</span>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {eventGroups.map((group) => (
                <section key={group.dispatchTaskRowId} className="rounded-[20px] border border-border/70 bg-background/75 p-3 shadow-sm">
                  <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                    <span className="font-medium text-foreground">Task {group.taskId}</span>
                    <span>dispatch {group.dispatchTaskRowId}</span>
                    {group.agentId ? <span>agent {group.agentId}</span> : null}
                    <span>{group.events.length} event{group.events.length === 1 ? '' : 's'}</span>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {group.events.map((event) => (
                      <TaskEventCard key={event.id} event={event} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </details>
      )}
    </div>
  )
}

function TabButton({
  label,
  tooltip,
  icon,
  active,
  highlight,
  onClick,
  onClose,
}: {
  label: string
  tooltip?: string
  icon?: React.ReactNode
  active: boolean
  highlight?: boolean
  onClick: () => void
  onClose?: () => void
}) {
  return (
    <div
      data-tab-active={active ? 'true' : 'false'}
      title={tooltip}
      className={cn(
        'group flex shrink-0 items-center gap-1.5 rounded-[16px] border px-2.5 py-1 transition duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md',
        active
          ? highlight
            ? 'border-[#3370FF]/40 bg-[#3370FF]/5 text-foreground shadow-sm'
            : 'border-primary/30 bg-background shadow-sm'
          : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      {icon}
      <button type="button" onClick={onClick} className="max-w-[180px] truncate">
        {label}
      </button>
      {onClose && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          className="rounded-full p-1 opacity-50 transition hover:bg-accent hover:opacity-100"
          title="关闭"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  )
}

function LinkCard({
  dataHomeCard,
  href,
  title,
  description,
}: {
  dataHomeCard?: boolean
  href: string
  title: string
  description: string
}) {
  return (
    <Link
      href={href}
      data-home-card={dataHomeCard ? 'true' : undefined}
      className="surface-panel-soft group rounded-[22px] px-4 py-3 shadow-sm transition duration-200 hover:-translate-y-1 hover:bg-primary/5 hover:shadow-md"
    >
      <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5">Shortcut</div>
      <div className="mt-1 text-sm font-medium transition-transform duration-200 group-hover:translate-x-0.5">{title}</div>
      <div className="mt-1 text-xs leading-5 text-muted-foreground">{description}</div>
    </Link>
  )
}

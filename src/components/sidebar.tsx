'use client'

import { Archive, ArchiveRestore, BarChart3, Bot, ChevronDown, ChevronRight, ClipboardList, FolderKanban, Layers, MessageSquare, PanelLeftClose, PanelLeftOpen, Pencil, Pin, PinOff, Plus, Search, Settings2, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import { AgentLibrary } from '@/components/agent-library'
import { AgentAvatar } from '@/components/agent-avatar'
import { TiltCard } from '@/components/tilt-card'
import { GlobalSearchTrigger } from '@/components/global-search-trigger'
import { ArtifactLibrary } from '@/components/artifact-library'
import { NewConversationDialog } from '@/components/new-conversation-dialog'
import { SettingsButton } from '@/components/settings-dialog'
import { ThemeToggle } from '@/components/theme-toggle'
import { UsageDashboard } from '@/components/usage-dashboard'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  deleteConversation as deleteConversationAPI,
  fetchAgents,
  fetchConversations,
  renameConversation as renameConversationAPI,
  toggleArchiveConversation as toggleArchiveConversationAPI,
  togglePinConversation as togglePinConversationAPI,
} from '@/lib/api'
import { subscribeUiCommand } from '@/lib/ui-command-events'
import { cn } from '@/lib/utils'
import type { AgentRow, ConversationRow } from '@/db/schema'
import { useActiveConversation, useAppStore, useConversationList, useUnreadCount } from '@/stores/app-store'

type Mode = 'conversations' | 'artifacts' | 'agents' | 'analytics'

export function Sidebar() {
  const rootRef = useRef<HTMLElement>(null)
  const mobileOpen = useAppStore((s) => s.mobileSidebarOpen)
  const setMobileSidebarOpen = useAppStore((s) => s.setMobileSidebarOpen)
  const conversations = useConversationList()
  const activeConversation = useActiveConversation()
  const activeId = useAppStore((s) => s.activeConversationId)
  const streamConnected = useAppStore((s) => s.streamConnected)
  const setActive = useAppStore((s) => s.setActiveConversation)
  const setConversations = useAppStore((s) => s.setConversations)
  const setAgents = useAppStore((s) => s.setAgents)
  const agents = useAppStore((s) => s.agents)
  const artifactCount = useAppStore((s) => Object.keys(s.artifacts).length)
  const removeConversation = useAppStore((s) => s.removeConversation)
  const upsertConversation = useAppStore((s) => s.upsertConversation)

  const [mode, setMode] = useState<Mode>('conversations')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  // 自动：< xl 时收起侧栏，>= xl 时展开
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1279px)')
    const handler = (e: MediaQueryListEvent | MediaQueryList) => setCollapsed(e.matches)
    handler(mq)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const handler = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) {
        setMobileSidebarOpen(false)
      }
    }

    handler(mq)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [setMobileSidebarOpen])

  const activeConversations = useMemo(
    () => conversations.filter((c) => !c.archived),
    [conversations],
  )
  const archivedConversations = useMemo(
    () => conversations.filter((c) => c.archived),
    [conversations],
  )

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return activeConversations
    return activeConversations.filter((c) => c.title.toLowerCase().includes(q))
  }, [activeConversations, search])

  const conversationCount = activeConversations.length
  const agentCount = Object.keys(agents).length

  const handleTogglePin = async (convId: string) => {
    try {
      const updated = await togglePinConversationAPI(convId)
      upsertConversation(updated)
    } catch (err) {
      console.error('[Sidebar] toggle pin failed', err)
    }
  }

  const handleToggleArchive = async (convId: string) => {
    try {
      const updated = await toggleArchiveConversationAPI(convId)
      upsertConversation(updated)
    } catch (err) {
      console.error('[Sidebar] toggle archive failed', err)
    }
  }

  const finishRename = async (convId: string, currentTitle: string, next: string) => {
    const trimmed = next.trim()
    setRenamingId(null)
    if (!trimmed || trimmed === currentTitle) return
    try {
      const updated = await renameConversationAPI(convId, trimmed)
      upsertConversation(updated)
    } catch (err) {
      console.error('[Sidebar] rename failed', err)
    }
  }

  useEffect(() => {
    fetchConversations()
      .then((list) => {
        setConversations(list)
      })
      .catch(console.error)
    fetchAgents().then(setAgents).catch(console.error)
  }, [setConversations, setAgents])

  useEffect(() => {
    return subscribeUiCommand((command) => {
      if (command === 'open-agents') {
        setCollapsed(false)
        setMode('agents')
        if (window.matchMedia('(max-width: 767px)').matches) {
          setMobileSidebarOpen(true)
        }
        return
      }
      // Mobile bottom nav mode switching
      const modeMatch = command.match(/^sidebar-mode-(.+)$/)
      if (modeMatch) {
        const targetMode = modeMatch[1] as Mode
        setMode(targetMode)
        // On mobile, close sidebar drawer after switching mode
        if (window.matchMedia('(max-width: 767px)').matches) {
          setMobileSidebarOpen(false)
        }
      }
    })
  }, [setMobileSidebarOpen])

  const deleteTarget = deleteTargetId ? conversations.find((c) => c.id === deleteTargetId) : null

  const confirmDelete = async () => {
    if (!deleteTargetId) return
    setDeleting(true)
    try {
      await deleteConversationAPI(deleteTargetId)
      removeConversation(deleteTargetId)
      setDeleteTargetId(null)
    } catch (err) {
      console.error('[Sidebar] delete failed', err)
    } finally {
      setDeleting(false)
    }
  }

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const header = root.querySelector<HTMLElement>('[data-sidebar-header]')
      const entry = root.querySelectorAll<HTMLElement>('[data-sidebar-entry]')
      const tabs = root.querySelectorAll<HTMLElement>('[data-sidebar-tab]')
      const items = root.querySelectorAll<HTMLElement>('[data-sidebar-item]')
      const activeItem = root.querySelector<HTMLElement>('[data-sidebar-active="true"]')
      const footer = root.querySelectorAll<HTMLElement>('[data-sidebar-footer]')

      const tl = gsap.timeline({ defaults: { ease: 'back.out(1.3)' } })

      if (header) {
        tl.fromTo(header, { opacity: 0, y: 10, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.28 })
      }
      if (tabs.length > 0) {
        tl.fromTo(tabs, { opacity: 0, y: 8, scale: 0.97, filter: 'blur(4px)' }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.24, stagger: 0.04 }, '<0.04')
      }
      if (entry.length > 0) {
        tl.fromTo(entry, { opacity: 0, y: 8, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.26, stagger: 0.05 }, '<0.03')
      }
      if (items.length > 0) {
        tl.fromTo(items, { opacity: 0, y: 10, scale: 0.97, filter: 'blur(4px)' }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.26, stagger: 0.04, ease: 'back.out(1.1)' }, '<0.05')
      }
      if (footer.length > 0) {
        tl.fromTo(footer, { opacity: 0, y: 8, filter: 'blur(4px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.24, stagger: 0.04 }, '<0.04')
      }

      if (header) {
        gsap.to(header, {
          y: -2,
          duration: 5.5,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        })
      }
      if (items.length > 0) {
        gsap.to(items, {
          y: -2,
          duration: 5.6,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          stagger: 0.02,
          delay: 0.2,
        })
      }
      if (activeItem) {
        gsap.fromTo(
          activeItem,
          { scale: 0.985, boxShadow: '0 0 0 rgba(0,0,0,0)' },
          {
            scale: 1,
            boxShadow: '0 12px 30px -18px rgba(51,112,255,0.45)',
            duration: 0.28,
            ease: 'back.out(1.6)',
          },
        )
      }
    },
    { scope: rootRef, dependencies: [conversationCount, agentCount, collapsed, mode, mobileOpen], revertOnUpdate: true },
  )

  return (
    <>
      {/* 移动端遮罩 —— sidebar 抽屉打开时点击关闭 */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}
      <aside
        ref={rootRef}
        suppressHydrationWarning
        className={cn(
          'surface-panel-strong flex min-h-0 shrink-0 flex-col overflow-hidden border-r border-border/70 backdrop-blur-xl transition-[width,transform] duration-200',
          collapsed ? 'w-14' : 'w-72',
          // 移动端：固定定位抽屉，默认 -translate-x-full 隐藏；打开时滑入。
          // 宽度沿用 collapsed / expanded 状态，避免在手机上把主工作区挤得过窄。
          'max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40',
          mobileOpen ? 'max-md:translate-x-0' : 'max-md:-translate-x-full',
        )}
        data-motion-surface="sidebar"
      >
      {/* Header */}
      <div
        data-sidebar-header
        className={cn(
          'flex shrink-0 items-center border-b border-border/70 bg-background/55',
          collapsed ? 'flex-col gap-1 px-1 py-2' : 'justify-between px-4 py-3',
        )}
      >
        {!collapsed && (
          <div className="min-w-0">
            <div className="surface-panel-soft inline-flex items-center gap-2 rounded-full px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] text-primary shadow-sm">
              Control shell
            </div>
            <h1 className="mt-1.5 truncate text-base font-semibold tracking-tight">AgentHub</h1>
            <p className="truncate text-[11px] text-muted-foreground">多 Agent 协作平台</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
              <span
                className={cn(
                'inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-medium uppercase tracking-[0.16em] shadow-sm',
                  streamConnected
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                )}
              >
                <span className={cn('size-1.5 rounded-full', streamConnected ? 'bg-emerald-500' : 'bg-amber-500')} />
                {streamConnected ? 'Live stream' : 'Stream idle'}
              </span>
              <span className="surface-panel-soft max-w-[170px] truncate rounded-full px-1.5 py-0.5 text-muted-foreground shadow-sm">
                {activeConversation ? activeConversation.title : 'No active conversation'}
              </span>
              <span className="surface-panel-soft rounded-full px-1.5 py-0.5 text-muted-foreground shadow-sm">
                {conversationCount} chats
              </span>
            </div>
          </div>
        )}
        <div className={cn('flex items-center', collapsed ? 'flex-col gap-1' : 'gap-0.5')}>
          <Button
            size="icon"
            variant="ghost"
            className="md:hidden"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="关闭侧边栏"
            title="关闭"
          >
            <X suppressHydrationWarning className="size-4" />
          </Button>
          <SettingsButton />
          <ThemeToggle />
          <Button
            size="icon"
            variant="ghost"
            className="group"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
            title={collapsed ? '展开' : '收起'}
          >
            {/* hover 时向「即将移动的方向」轻推：收起态推右（要展开），展开态推左（要收起）*/}
            <span
              className={cn(
                'inline-flex motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-active:scale-90',
                collapsed
                  ? 'motion-safe:group-hover:translate-x-0.5'
                  : 'motion-safe:group-hover:-translate-x-0.5',
              )}
            >
              {collapsed ? (
                <PanelLeftOpen suppressHydrationWarning className="size-4" />
              ) : (
                <PanelLeftClose suppressHydrationWarning className="size-4" />
              )}
            </span>
          </Button>
        </div>
      </div>

      {/* Tab 切换（两排垂直排列）*/}
      <div
        className={cn(
          'shrink-0 border-b border-border/70 bg-background/25 max-md:hidden',
          collapsed ? 'flex flex-col items-center gap-1 px-1 py-2' : 'flex flex-col gap-1 px-3 py-2',
        )}
      >
      <TabButton
          dataSidebarTab
          mode={mode}
          self="conversations"
          collapsed={collapsed}
          onClick={() => setMode('conversations')}
          icon={<MessageSquare suppressHydrationWarning className="size-4" />}
          label="对话"
          count={conversationCount}
        />
      <TabButton
          dataSidebarTab
          mode={mode}
          self="artifacts"
          collapsed={collapsed}
          onClick={() => setMode('artifacts')}
          icon={<Layers suppressHydrationWarning className="size-4" />}
          label="产物库"
          count={artifactCount}
        />
      <TabButton
          dataSidebarTab
          mode={mode}
          self="agents"
          collapsed={collapsed}
          onClick={() => setMode('agents')}
          icon={<Bot suppressHydrationWarning className="size-4" />}
          label="Agents"
          count={agentCount}
        />
      <TabButton
          dataSidebarTab
          mode={mode}
          self="analytics"
          collapsed={collapsed}
          onClick={() => setMode('analytics')}
          icon={<BarChart3 suppressHydrationWarning className="size-4" />}
          label="分析"
          count={0}
        />
        <Link
          href="/audit"
          className={cn(
            'surface-panel-soft flex items-center gap-2 rounded-[14px] px-2.5 py-2 text-sm text-muted-foreground transition hover:-translate-y-0.5 hover:text-foreground',
            collapsed && 'justify-center px-2',
          )}
          title="任务审计"
        >
          <ClipboardList suppressHydrationWarning className="size-4" />
          {!collapsed && <span>审计</span>}
        </Link>
        <Link
          href="/management"
          className={cn(
            'surface-panel-soft flex items-center gap-2 rounded-[14px] px-2.5 py-2 text-sm text-muted-foreground transition hover:-translate-y-0.5 hover:text-foreground',
            collapsed && 'justify-center px-2',
          )}
          title="AgentHub 2.0 管理"
        >
          <Settings2 suppressHydrationWarning className="size-4" />
          {!collapsed && <span>管理</span>}
        </Link>
        <Link
          href="/projects"
          className={cn(
            'flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground',
            collapsed && 'justify-center px-2',
          )}
          title="Project Workspace"
        >
          <FolderKanban className="size-4" />
          {!collapsed && <span>项目</span>}
        </Link>
      </div>

      {/* 内容区按 mode 分发 */}
      {mode === 'conversations' ? (
        <>
          {/* New conversation button */}
          <div className={cn('shrink-0', collapsed ? 'flex justify-center py-2.5' : 'px-3 pt-3')}>
            {collapsed ? (
              <Button
                size="icon"
                variant="outline"
                onClick={() => setDialogOpen(true)}
                title="新建对话"
                className="rounded-[16px] shadow-sm"
              >
                <Plus suppressHydrationWarning className="size-4" />
              </Button>
            ) : (
              <Button
                className="w-full justify-start gap-2 rounded-[16px] shadow-sm"
                variant="outline"
                onClick={() => setDialogOpen(true)}
              >
                <Plus suppressHydrationWarning className="size-4" />
                新建对话
              </Button>
            )}
          </div>

          {/* Search box (only when not collapsed) */}
          {!collapsed && activeConversations.length > 0 && (
            <div className="shrink-0 px-3 pt-2 pb-2">
              <div className="surface-panel-soft flex items-center gap-2 rounded-[18px] px-2.5 py-2 shadow-sm">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="搜索会话、Agent 或标题…"
                    className="control-field-sm w-full pl-7 pr-7 text-xs"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                      title="清除"
                    >
                      <X suppressHydrationWarning className="size-3" />
                    </button>
                  )}
                </div>
                <GlobalSearchTrigger />
              </div>
            </div>
          )}

          {/* Conversation list */}
          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-1 p-2">
              {filteredConversations.length === 0
                ? !collapsed && (
                    <div className="px-3 py-8 text-center text-xs text-muted-foreground">
                      {search.trim()
                        ? `没有匹配「${search.trim()}」的会话`
                        : '没有可继续的会话，点上方“新建”开始。'}
                    </div>
                  )
                : filteredConversations.map((c) => {
                    const firstAgent = c.agentIds[0] ? agents[c.agentIds[0]] : null
                    const isActive = activeId === c.id

                    if (collapsed) {
                      return (
                        <CollapsedItem
                          key={c.id}
                          conv={c}
                          firstAgent={firstAgent}
                          isActive={isActive}
                          onActivate={() => setActive(c.id)}
                        />
                      )
                    }

                    return (
                      <ConversationItem
                        key={c.id}
                        conversation={c}
                        firstAgent={firstAgent}
                        isActive={isActive}
                        isRenaming={renamingId === c.id}
                        onActivate={() => setActive(c.id)}
                        onTogglePin={() => void handleTogglePin(c.id)}
                        onToggleArchive={() => void handleToggleArchive(c.id)}
                        onStartRename={() => setRenamingId(c.id)}
                        onFinishRename={(next) => void finishRename(c.id, c.title, next)}
                        onRequestDelete={() => setDeleteTargetId(c.id)}
                      />
                    )
                  })}
            </div>

            {/* 已归档区：可折叠，展开后每项可取消归档 */}
            {!collapsed && archivedConversations.length > 0 && (
              <div className="border-t border-border/70 p-2">
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  className="surface-panel-soft flex w-full items-center gap-2 rounded-[14px] px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:-translate-y-0.5 hover:text-foreground"
                >
                  {showArchived ? (
                    <ChevronDown className="size-3.5" />
                  ) : (
                    <ChevronRight className="size-3.5" />
                  )}
                  <Archive className="size-3.5" />
                  <span>已归档</span>
                  <span className="ml-auto tabular-nums">{archivedConversations.length}</span>
                </button>
                {showArchived && (
                  <div className="mt-1 space-y-1">
                    {archivedConversations.map((c) => {
                      const firstAgent = c.agentIds[0] ? agents[c.agentIds[0]] : null
                      return (
                        <ConversationItem
                          key={c.id}
                          conversation={c}
                          firstAgent={firstAgent}
                          isActive={activeId === c.id}
                          isRenaming={renamingId === c.id}
                          isArchived
                          onActivate={() => setActive(c.id)}
                          onTogglePin={() => void handleTogglePin(c.id)}
                          onToggleArchive={() => void handleToggleArchive(c.id)}
                          onStartRename={() => setRenamingId(c.id)}
                          onFinishRename={(next) => void finishRename(c.id, c.title, next)}
                          onRequestDelete={() => setDeleteTargetId(c.id)}
                        />
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </>
      ) : mode === 'artifacts' ? (
        !collapsed && <ArtifactLibrary />
      ) : mode === 'agents' ? (
        !collapsed && <AgentLibrary />
      ) : (
        !collapsed && <UsageDashboard />
      )}

      <NewConversationDialog open={dialogOpen} onOpenChange={setDialogOpen} />

      <Dialog open={!!deleteTargetId} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除会话</DialogTitle>
            <DialogDescription>
              确定要删除「{deleteTarget?.title}」吗？该会话的所有消息、产物和工作区都会一并清除，无法恢复。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTargetId(null)}>
              取消
            </Button>
            <Button
              variant="default"
              className="bg-red-600 hover:bg-red-700"
              onClick={() => void confirmDelete()}
              disabled={deleting}
            >
              {deleting ? '删除中...' : '删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
    </>
  )
}

function CollapsedItem({
  conv,
  firstAgent,
  isActive,
  onActivate,
}: {
  conv: ConversationRow
  firstAgent: AgentRow | null
  isActive: boolean
  onActivate: () => void
}) {
  const unread = useUnreadCount(conv.id)
  return (
    <button
      type="button"
      onClick={onActivate}
      title={conv.title}
      data-sidebar-item="true"
      data-sidebar-active={isActive ? 'true' : undefined}
      className={cn(
        'surface-panel-soft relative flex w-full justify-center rounded-[14px] p-1.5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md',
        isActive && 'ring-2 ring-primary/35 shadow-md',
      )}
    >
      {isActive && <span className="absolute left-0 top-1.5 h-[calc(100%-0.75rem)] w-1 rounded-full bg-primary shadow-sm" />}
      {firstAgent ? (
        <AgentAvatar agent={firstAgent} size="md" />
      ) : (
        <Avatar className="size-8">
          <AvatarFallback className="text-sm">?</AvatarFallback>
        </Avatar>
      )}
      {conv.pinnedAt && (
        <Pin className="absolute -right-0 -top-0 size-3 fill-amber-400 text-amber-500" />
      )}
      {unread > 0 && !isActive && (
        <span className="absolute -bottom-0.5 -right-0.5 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-medium leading-none text-white">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </button>
  )
}

function ConversationItem({
  conversation,
  firstAgent,
  isActive,
  isRenaming,
  isArchived = false,
  onActivate,
  onTogglePin,
  onToggleArchive,
  onStartRename,
  onFinishRename,
  onRequestDelete,
}: {
  conversation: ConversationRow
  firstAgent: AgentRow | null
  isActive: boolean
  isRenaming: boolean
  isArchived?: boolean
  onActivate: () => void
  onTogglePin: () => void
  onToggleArchive: () => void
  onStartRename: () => void
  onFinishRename: (next: string) => void | Promise<void>
  onRequestDelete: () => void
}) {
  const isPinned = !!conversation.pinnedAt
  const unread = useUnreadCount(conversation.id)
  return (
    <div
      data-sidebar-item="true"
      data-sidebar-active={isActive ? 'true' : undefined}
      className={cn(
        'surface-panel-soft group relative flex w-full items-center gap-3 rounded-[16px] border border-transparent px-2.5 py-2 transition duration-200 hover:-translate-y-0.5 hover:border-border/70 hover:shadow-md',
        isActive && 'border-primary/30 bg-primary/5 shadow-md',
        isPinned && !isActive && 'bg-amber-50/40 dark:bg-amber-950/10',
      )}
    >
      {isActive && <span className="absolute left-0 top-2 h-[calc(100%-1rem)] w-1 rounded-full bg-primary shadow-sm" />}
      {isPinned && !isActive && <span className="absolute left-0 top-2 h-[calc(100%-1rem)] w-1 rounded-full bg-amber-400 shadow-sm" />}
      <button
        type="button"
        onClick={onActivate}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
        disabled={isRenaming}
      >
        <div className="relative">
          {firstAgent ? (
            <TiltCard tiltDegree={6}>
              <AgentAvatar agent={firstAgent} size="lg" />
            </TiltCard>
          ) : (
            <Avatar className="size-9 shrink-0">
              <AvatarFallback className="text-sm">?</AvatarFallback>
            </Avatar>
          )}
          {unread > 0 && !isActive && (
            <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-medium leading-none text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {isRenaming ? (
            <RenameInput
              key={conversation.id}
              initial={conversation.title}
              onCommit={(next) => onFinishRename(next)}
              onCancel={() => onFinishRename(conversation.title)}
            />
          ) : (
            <div className="flex items-center gap-1">
              {isPinned && <Pin className="size-3 shrink-0 fill-amber-400 text-amber-500" />}
              <div className="truncate text-sm font-medium">{conversation.title}</div>
            </div>
          )}
          <div className="truncate text-xs text-muted-foreground">
            {conversation.mode === 'single' ? '单聊' : '群聊'} · {conversation.agentIds.length} 位 Agent
          </div>
        </div>
      </button>
      {!isRenaming && (
        <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onTogglePin()
              }}
              title={isPinned ? '取消置顶' : '置顶'}
              className={cn(
                'rounded-full p-1 transition-colors hover:bg-accent',
                isPinned ? 'text-amber-500 hover:text-amber-600' : 'hover:text-amber-500',
              )}
            >
              {isPinned ? (
                <PinOff suppressHydrationWarning className="size-4" />
              ) : (
                <Pin suppressHydrationWarning className="size-4" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onToggleArchive()
              }}
              title={isArchived ? '取消归档' : '归档'}
              className="rounded-full p-1 transition-colors hover:bg-accent hover:text-sky-500"
            >
              {isArchived ? (
                <ArchiveRestore suppressHydrationWarning className="size-4" />
              ) : (
                <Archive suppressHydrationWarning className="size-4" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onStartRename()
              }}
              title="重命名"
              className="rounded-full p-1 transition-colors hover:bg-accent hover:text-primary"
            >
              <Pencil suppressHydrationWarning className="size-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onRequestDelete()
              }}
              title="删除会话"
              className="rounded-full p-1 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
            >
              <Trash2 suppressHydrationWarning className="size-4" />
            </button>
        </div>
      )}
    </div>
  )
}

function RenameInput({
  initial,
  onCommit,
  onCancel,
}: {
  initial: string
  onCommit: (next: string) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])

  return (
    <input
      ref={ref}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onBlur={() => onCommit(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          onCommit(draft)
        } else if (e.key === 'Escape') {
          e.preventDefault()
          onCancel()
        }
      }}
      maxLength={100}
      className="control-field-sm w-full text-sm font-medium"
    />
  )
}

function TabButton({
  mode,
  self,
  collapsed,
  onClick,
  icon,
  label,
  count,
  dataSidebarTab,
}: {
  mode: Mode
  self: Mode
  collapsed: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
  count: number
  dataSidebarTab?: boolean
}) {
  const active = mode === self
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={label}
        data-sidebar-tab={dataSidebarTab ? 'true' : undefined}
        className={cn(
          'surface-panel-soft flex size-9 items-center justify-center rounded-[14px] transition duration-200 shadow-sm',
          active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:-translate-y-0.5 hover:text-foreground hover:shadow-md',
        )}
      >
        {icon}
      </button>
    )
  }
  return (
    <button
        type="button"
        onClick={onClick}
        data-sidebar-tab={dataSidebarTab ? 'true' : undefined}
        className={cn(
          'surface-panel-soft flex w-full items-center justify-between rounded-[18px] border px-3 py-2 text-xs font-medium transition duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md',
          active
            ? 'border-primary/30 bg-primary text-primary-foreground'
            : 'border-transparent text-muted-foreground hover:border-border/70 hover:text-foreground',
        )}
      >
      <span className="flex min-w-0 items-center gap-2">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <span
        className={cn(
          'surface-panel-soft inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums shadow-sm',
          active
            ? 'bg-white/18 text-primary-foreground'
            : 'text-muted-foreground',
        )}
      >
        {count}
      </span>
    </button>
  )
}

'use client'

import { AlertTriangle, FilePenLine, FolderOpen, FolderTree, Layers, Menu, MessagesSquare, UserPlus, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import { AddAgentDialog } from '@/components/add-agent-dialog'
import { AgentInfoPopover } from '@/components/agent-info-popover'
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

  const openFiles = useOpenFiles(conv?.id ?? '')
  const activeTab = useActiveTab(conv?.id ?? '')
  const pendingWrites = usePendingWrites(conv?.id ?? null)
  const pendingHandoffs = usePendingHandoffs(conv?.id ?? null)
  const taskEvents = useTaskEventsForConversation(conv?.id ?? null)
  const pendingById = useMemo(
    () => new Map(pendingWrites.map((p) => [p.id, p])),
    [pendingWrites],
  )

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
        // 404 是预期的 — localStorage 中可能残留旧的会话 ID
        if (!/HTTP 404/.test(String(err))) console.warn('[ChatPanel] fetch pending dispatch plans failed', err)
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
        // 404 是预期的 — localStorage 中可能残留旧的会话 ID
        if (!/HTTP 404/.test(String(err))) console.warn('[ChatPanel] fetch pending handoffs failed', err)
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
        // 404 是预期的 — localStorage 中可能残留旧的会话 ID
        if (!/HTTP 404/.test(String(err))) console.warn('[ChatPanel] fetch task events failed', err)
      })

    return () => {
      cancelled = true
    }
  }, [conv, applyEvent])

  if (!conv) {
    return (
      <main className="flex min-w-0 flex-1 items-center justify-center bg-background/40 px-4">
        <section className="surface-panel-strong w-full max-w-3xl rounded-[32px] p-6 md:p-8">
          <div className="grid gap-6 md:grid-cols-[1.1fr_0.9fr] md:items-center">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.24em] text-primary">
                Workspace entrance
              </div>
              <div className="flex size-16 items-center justify-center rounded-[1.4rem] border bg-background/80 shadow-sm">
                <MessagesSquare className="size-7 text-muted-foreground" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">开始你的多 Agent 协作</h2>
                <p className="max-w-xl text-sm leading-7 text-muted-foreground sm:text-[15px]">
                  从左侧选择一个会话继续聊天，或点击「+ 新建对话」选择一个或多个 Agent 开始。
                  这个工作台会自动把对话、文件、产物和审批放在同一条视觉脉络里。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setMobileSidebarOpen(true)} className="md:hidden">
                  打开会话列表
                </Button>
                <Badge variant="outline" className="rounded-full px-3 py-1 text-[11px]">
                  {conversationCount} 个会话
                </Badge>
                <Badge variant="outline" className="rounded-full px-3 py-1 text-[11px]">
                  {Object.keys(agents).length} 个 Agent
                </Badge>
                <Badge variant={streamConnected ? 'default' : 'outline'} className="rounded-full px-3 py-1 text-[11px]">
                  {streamConnected ? '流已连接' : '流未连接'}
                </Badge>
              </div>
            </div>
            <div className="grid gap-3">
              <div className="surface-panel rounded-3xl p-4">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">What happens here</div>
                <div className="mt-3 grid gap-3">
                  <div className="rounded-2xl border bg-background/80 px-4 py-3">
                    <div className="text-sm font-medium">Conversation first</div>
                    <div className="mt-1 text-xs leading-5 text-muted-foreground">聊天、审批、问答和调度都跟着会话上下文走。</div>
                  </div>
                  <div className="rounded-2xl border bg-background/80 px-4 py-3">
                    <div className="text-sm font-medium">Artifact second</div>
                    <div className="mt-1 text-xs leading-5 text-muted-foreground">文件树和产物预览独立，但始终与当前会话关联。</div>
                  </div>
                  <div className="rounded-2xl border bg-background/80 px-4 py-3">
                    <div className="text-sm font-medium">Approvals last</div>
                    <div className="mt-1 text-xs leading-5 text-muted-foreground">待审批命令和写入保持在可见、可控的边界内。</div>
                  </div>
                </div>
              </div>
              <div className="surface-panel-soft rounded-3xl px-4 py-3">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Next action</div>
                <div className="mt-1 text-sm font-medium">在左侧点「+ 新建对话」或选择一个已有会话继续。</div>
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
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background/55 backdrop-blur-xl"
    >
      <header className="surface-panel flex shrink-0 items-center gap-3 overflow-hidden border-b border-border/70 px-3 py-2">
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
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  <AlertTriangle className="size-2.5" />
                  本地
                </span>
              )}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {conv.mode === 'single' ? '单聊' : '群聊'} · {participantAgents.length} 位 Agent
            </div>
          </div>
        </div>
        <div className="flex min-w-0 max-w-[65%] shrink-0 items-center gap-1 overflow-x-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
            onClick={() => setArtifactsOpen(true)}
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
          <Badge variant={streamConnected ? 'default' : 'outline'} className="gap-1 px-1.5 text-[11px]">
            <span
              className={`size-1.5 rounded-full ${streamConnected ? 'bg-green-500' : 'bg-zinc-400'}`}
            />
            {streamConnected ? '已连接' : '断开'}
          </Badge>
        </div>
      </header>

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
        <>
          <PinnedMessagesBar conversationId={conv.id} />
          <MessageList conversationId={conv.id} />
          <PendingBashCommandsPanel conversationId={conv.id} />
          <PendingMcpToolApprovalsPanel conversationId={conv.id} />
          <PendingWritesPanel conversationId={conv.id} />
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
          <MessageInput conversationId={conv.id} />
        </>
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
    <div className="shrink-0 space-y-2 border-t bg-sky-50/30 px-4 py-2.5 dark:bg-sky-950/10">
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
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="font-medium">Task event audit timeline</div>
            <div className="text-[10px] text-muted-foreground">
              {taskEvents.length} events · {eventGroups.length} task{eventGroups.length === 1 ? '' : 's'}
            </div>
          </div>
          {agentGroups.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {agentGroups.map((group) => {
                const latest = describeTaskEventForAudit(group.latestEvent)
                const agentName = agents.find((agent) => agent.id === group.agentId)?.name ?? group.agentId
                return (
                  <div
                    key={group.agentId}
                    className="rounded border bg-background/70 px-2 py-1 text-muted-foreground"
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
              <section key={group.dispatchTaskRowId} className="rounded-md border bg-background/70 p-2">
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
        'group flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 transition',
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
          className="rounded p-0.5 opacity-50 transition hover:bg-accent hover:opacity-100"
          title="关闭"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  )
}

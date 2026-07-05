'use client'

import { BarChart3, Bot, Layers, MessageSquare, PanelRightOpen } from 'lucide-react'

import { emitUiCommand } from '@/lib/ui-command-events'
import { useAppStore } from '@/stores/app-store'

/**
 * MobileBottomNav — 手机端底部导航栏（< md 断点显示）。
 *
 * 功能：
 * - 4 个主 Tab：对话 / 产物库 / Agents / 分析
 * - 中央「展开」按钮：打开侧栏抽屉
 *
 * 仅在 max-md 视口显示，大屏隐藏。
 */
export function MobileBottomNav() {
  const setMobileSidebarOpen = useAppStore((s) => s.setMobileSidebarOpen)
  const artifactCount = useAppStore((s) => Object.keys(s.artifacts).length)
  const agents = useAppStore((s) => s.agents)
  const conversationCount = useAppStore((s) => Object.keys(s.conversations).length)
  const agentCount = Object.keys(agents).length

  const tabs = [
    {
      icon: MessageSquare,
      label: '对话',
      command: 'sidebar-mode-conversations' as const,
      badge: conversationCount,
    },
    {
      icon: Layers,
      label: '产物库',
      command: 'sidebar-mode-artifacts' as const,
      badge: artifactCount,
    },
    {
      icon: Bot,
      label: 'Agents',
      command: 'sidebar-mode-agents' as const,
      badge: agentCount,
    },
    {
      icon: BarChart3,
      label: '分析',
      command: 'sidebar-mode-analytics' as const,
      badge: 0,
    },
  ]

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-around border-t border-border/70 bg-card/95 px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.12)] backdrop-blur-xl md:hidden safe-area-bottom">
      {tabs.map((tab) => (
        <button
          key={tab.command}
          type="button"
          onClick={() => emitUiCommand(tab.command)}
          className="group relative flex flex-1 flex-col items-center gap-0.5 rounded-[18px] px-2 py-1.5 text-[10px] font-medium text-muted-foreground transition duration-200 hover:-translate-y-0.5 hover:text-foreground"
          title={tab.label}
        >
          <tab.icon suppressHydrationWarning className="size-5" />
          <span>{tab.label}</span>
          {tab.badge > 0 && (
            <span className="absolute right-1/2 top-0.5 inline-flex h-3.5 min-w-3.5 translate-x-[200%] items-center justify-center rounded-full bg-primary px-1 text-[8px] font-medium leading-none text-primary-foreground">
              {tab.badge > 99 ? '99+' : tab.badge}
            </span>
          )}
        </button>
      ))}

      {/* 展开侧栏按钮 */}
      <button
        type="button"
        onClick={() => setMobileSidebarOpen(true)}
        className="group relative flex flex-1 flex-col items-center gap-0.5 rounded-[18px] px-2 py-1.5 text-[10px] font-medium text-muted-foreground transition duration-200 hover:-translate-y-0.5 hover:text-foreground"
        title="展开侧栏"
      >
        <PanelRightOpen suppressHydrationWarning className="size-5" />
        <span>展开</span>
      </button>
    </nav>
  )
}

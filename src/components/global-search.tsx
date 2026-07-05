'use client'

import { CornerDownLeft, Loader2, Search, SearchX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useSearchStore } from '@/stores/search-store'

import { SearchResultItem } from './search-result-item'

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border border-border/70 bg-background/80 px-1.5 font-sans text-[10px] font-medium text-muted-foreground shadow-sm">
      {children}
    </kbd>
  )
}

export function GlobalSearch() {
  const isOpen = useSearchStore((s) => s.isOpen)
  const openSearch = useSearchStore((s) => s.openSearch)
  const closeSearch = useSearchStore((s) => s.closeSearch)
  const query = useSearchStore((s) => s.query)
  const setQuery = useSearchStore((s) => s.setQuery)
  const hits = useSearchStore((s) => s.hits)
  const loading = useSearchStore((s) => s.loading)
  const error = useSearchStore((s) => s.error)
  const jumpToHit = useSearchStore((s) => s.jumpToHit)

  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  // ⌘K / Ctrl+K 全局快捷键。挂在常驻弹窗上，侧栏折叠时也生效。
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openSearch])

  useEffect(() => {
    if (isOpen) {
      setActive(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [isOpen])

  useEffect(() => {
    setActive(0)
  }, [hits])

  useGSAP(
    () => {
      const root = panelRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      if (!isOpen) return

      const rows = root.querySelectorAll<HTMLElement>('[data-search-anim-row]')
      gsap.fromTo(
        rows,
        { opacity: 0, y: 8, scale: 0.99 },
        { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: 'power2.out', stagger: 0.04 },
      )
    },
    { scope: panelRef, dependencies: [isOpen, hits.length, loading, error, query.length], revertOnUpdate: true },
  )

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, Math.max(hits.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && hits[active]) {
      e.preventDefault()
      jumpToHit(hits[active])
    }
  }

  const tooShort = query.trim().length < 2
  const showEmpty = !error && !tooShort && hits.length === 0 && !loading

  return (
    <Dialog open={isOpen} onOpenChange={(o) => { if (!o) closeSearch() }}>
      <DialogContent
        showCloseButton={false}
        className="top-[10%] max-w-2xl translate-y-0 gap-0 overflow-hidden rounded-[32px] border border-border/70 p-0 shadow-[0_36px_100px_rgba(15,23,42,0.18)] backdrop-blur-xl"
      >
        <DialogTitle className="sr-only">搜索消息</DialogTitle>

        <div ref={panelRef} className="surface-panel-strong">
          {/* 搜索输入 */}
          <div className="border-b border-border/70 bg-background/90 px-4 py-4">
            <div className="flex items-center gap-3 rounded-[22px] border border-border/70 bg-background/80 px-4 py-3 shadow-sm">
              {loading ? (
                <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" />
              ) : (
                <Search className="size-5 shrink-0 text-muted-foreground" />
              )}
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKey}
                placeholder="搜索所有会话的消息…"
                maxLength={200}
                className="h-full flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="grid size-7 shrink-0 place-items-center rounded-full border border-transparent text-muted-foreground transition-colors hover:border-border/70 hover:bg-muted hover:text-foreground"
                  aria-label="清除"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full border border-border/70 bg-background px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                支持跨会话检索
              </span>
              <span className="rounded-full border border-border/70 bg-background px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                ⌘K / Ctrl K
              </span>
              <span className="rounded-full border border-border/70 bg-background px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                回车打开结果
              </span>
            </div>
          </div>

          {/* 结果区 */}
          <div className="max-h-[58vh] min-h-[7rem] overflow-y-auto bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(248,250,252,0.98))] p-3 dark:bg-[linear-gradient(180deg,rgba(2,6,23,0.88),rgba(15,23,42,0.92))]">
            {error && (
              <div data-search-anim-row className="surface-panel-soft rounded-[28px] border border-destructive/20 bg-destructive/5 px-6 py-12 text-center shadow-sm">
                <SearchX className="mx-auto size-7 text-muted-foreground/70" />
                <p className="mt-3 text-sm font-medium text-foreground">搜索失败</p>
                <p className="mt-1 text-xs text-muted-foreground">{error}</p>
              </div>
            )}

            {!error && tooShort && (
              <div data-search-anim-row className="surface-panel-soft rounded-[28px] border border-border/70 bg-background/80 px-6 py-12 text-center shadow-sm">
                <Search className="mx-auto size-7 text-muted-foreground/70" />
                <p className="mt-3 text-sm font-medium text-foreground">输入至少 2 个字符开始搜索</p>
                <p className="mt-1 text-xs text-muted-foreground">支持中英文 · 跨所有会话查找消息内容</p>
              </div>
            )}

            {showEmpty && (
              <div data-search-anim-row className="surface-panel-soft rounded-[28px] border border-border/70 bg-background/80 px-6 py-12 text-center shadow-sm">
                <SearchX className="mx-auto size-7 text-muted-foreground/70" />
                <p className="mt-3 text-sm font-medium text-foreground">没有找到匹配的消息</p>
                <p className="mt-1 text-xs text-muted-foreground">换个关键词试试</p>
              </div>
            )}

            {hits.length > 0 && (
              <ul role="listbox" className="space-y-2">
                {hits.map((hit, i) => (
                  <SearchResultItem
                    key={hit.messageId}
                    hit={hit}
                    active={i === active}
                    onClick={() => jumpToHit(hit)}
                  />
                ))}
              </ul>
            )}
          </div>

          {/* 底部：键盘提示 + 结果数 */}
          <div className="flex flex-col gap-2 border-t border-border/70 bg-background/90 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                导航
              </span>
              <span className="flex items-center gap-1">
                <Kbd>
                  <CornerDownLeft className="size-3" />
                </Kbd>
                打开
              </span>
              <span className="flex items-center gap-1">
                <Kbd>esc</Kbd>
                关闭
              </span>
            </div>
            <span className="tabular-nums">
              {loading ? '搜索中…' : hits.length > 0 ? `${hits.length} 条结果` : ''}
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

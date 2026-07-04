'use client'

import { type ReactNode, useEffect, useRef } from 'react'

/**
 * StarBorder — 闪耀边框动画（react-bits StarBorder 模式）。
 * 使用 CSS conic-gradient 旋转实现的边框扫描效果。
 */
type StarBorderProps = {
  children: ReactNode
  className?: string
  color?: string
  speed?: number
}

export function StarBorder({
  children,
  className = '',
  color = 'rgba(51,112,255,0.4)',
  speed = 3,
}: StarBorderProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.style.setProperty('--sb-speed', `${speed}s`)
  }, [speed])

  return (
    <div
      ref={rootRef}
      className={`relative overflow-hidden rounded-[inherit] ${className}`}
    >
      {/* 旋转边框 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[1px] rounded-[inherit] opacity-60"
        style={{
          background: `conic-gradient(from 0deg at 50% 50%, transparent, ${color}, transparent 30%, ${color} 60%, transparent 80%)`,
          WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 1px), #000 calc(100% - 1px))',
          mask: 'radial-gradient(farthest-side, transparent calc(100% - 1px), #000 calc(100% - 1px))',
          animation: `star-border-spin var(--sb-speed, 3s) linear infinite`,
        }}
      />
      {children}
      <style>{`
        @keyframes star-border-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}

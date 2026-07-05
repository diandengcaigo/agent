'use client'

import { type ReactNode, useRef } from 'react'

/**
 * SpotlightCard — 聚光灯效果卡片（react-bits SpotlightCard 模式）。
 * 鼠标 hover 时跟随光源，与 TiltCard 互补。
 */
type SpotlightProps = {
  children: ReactNode
  className?: string
}

export function SpotlightCard({ children, className = '' }: SpotlightProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = rootRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    el.style.setProperty('--sx', `${x}%`)
    el.style.setProperty('--sy', `${y}%`)
  }

  const handleMouseLeave = () => {
    const el = rootRef.current
    if (!el) return
    el.style.setProperty('--sx', '50%')
    el.style.setProperty('--sy', '50%')
  }

  return (
    <div
      ref={rootRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden ${className}`}
      style={{ ['--sx' as string]: '50%', ['--sy' as string]: '50%' }}
    >
      {/* 聚光灯 overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[100%] opacity-0 transition-opacity duration-[250ms] group-hover:opacity-100"
        style={{
          background: `radial-gradient(circle 240px at var(--sx, 50%) var(--sy, 50%), rgba(51,112,255,0.12), transparent 60%)`,
        }}
      />
      {children}
    </div>
  )
}

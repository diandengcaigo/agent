'use client'

import { type ReactNode, useRef } from 'react'

/**
 * BorderGlow — 鼠标跟随的辉光边框（react-bits BorderGlow 模式）。
 * 纯 CSS radial-gradient + 鼠标位置追踪。
 */
type BorderGlowProps = {
  children: ReactNode
  className?: string
  /** 辉光颜色 */
  glowColor?: string
  /** 辉光大小（px） */
  glowSize?: number
}

export function BorderGlow({
  children,
  className = '',
  glowColor = 'rgba(51,112,255,0.35)',
  glowSize = 300,
}: BorderGlowProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = rootRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    el.style.setProperty('--gx', `${x}%`)
    el.style.setProperty('--gy', `${y}%`)
  }

  const handleMouseLeave = () => {
    const el = rootRef.current
    if (!el) return
    el.style.setProperty('--gx', '50%')
    el.style.setProperty('--gy', '50%')
  }

  return (
    <div
      ref={rootRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden ${className}`}
      style={{
        ['--gx' as string]: '50%',
        ['--gy' as string]: '50%',
      }}
    >
      {/* 辉光 overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: `radial-gradient(circle ${glowSize}px at var(--gx, 50%) var(--gy, 50%), ${glowColor}, transparent 70%)`,
        }}
      />
      {children}
    </div>
  )
}

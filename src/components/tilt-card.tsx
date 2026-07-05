'use client'

import { type ReactNode, useRef } from 'react'

type TiltCardProps = {
  children: ReactNode
  className?: string
  /** 倾斜角度大小（度） */
  tiltDegree?: number
}

/**
 * TiltCard — 鼠标 hover 时卡片跟随鼠标倾斜。
 * 纯 CSS + JS 驱动，无额外依赖。参考 react-bits TiltedCard 模式。
 */
export function TiltCard({ children, className = '', tiltDegree = 8 }: TiltCardProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = rootRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    const tiltX = (y - 0.5) * tiltDegree * -1
    const tiltY = (x - 0.5) * tiltDegree
    el.style.setProperty('--rx', `${tiltX}deg`)
    el.style.setProperty('--ry', `${tiltY}deg`)
    // 跟光效果
    el.style.setProperty('--sx', `${x * 100}%`)
    el.style.setProperty('--sy', `${y * 100}%`)
  }

  const handleMouseLeave = () => {
    const el = rootRef.current
    if (!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--sx', '50%')
    el.style.setProperty('--sy', '50%')
  }

  return (
    <div
      ref={rootRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={className}
      style={{
        transform: 'perspective(400px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))',
        transition: 'transform 0.15s ease-out',
        transformStyle: 'preserve-3d',
      }}
    >
      {children}
    </div>
  )
}

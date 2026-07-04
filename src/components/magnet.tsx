'use client'

import { type ReactNode, useRef } from 'react'

/**
 * Magnet — 磁吸按钮效果（react-bits Magnet 模式）。
 * 鼠标 hover 时元素朝向鼠标方向轻微偏移。
 */
type MagnetProps = {
  children: ReactNode
  className?: string
  /** 磁吸强度（px） */
  strength?: number
}

export function Magnet({ children, className = '', strength = 12 }: MagnetProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = rootRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left - rect.width / 2
    const y = e.clientY - rect.top - rect.height / 2
    el.style.setProperty('--mx', `${(x / rect.width) * strength}px`)
    el.style.setProperty('--my', `${(y / rect.height) * strength}px`)
  }

  const handleMouseLeave = () => {
    const el = rootRef.current
    if (!el) return
    el.style.setProperty('--mx', '0px')
    el.style.setProperty('--my', '0px')
  }

  return (
    <div
      ref={rootRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`inline-block transition-[transform] duration-[120ms] ease-out ${className}`}
      style={{ transform: 'translate(var(--mx, 0px), var(--my, 0px))' }}
    >
      {children}
    </div>
  )
}

'use client'

import { useEffect, useRef } from 'react'

/**
 * TargetCursor — 鼠标周围跟随移动的光晕/靶心效果（react-bits TargetCursor 模式）。
 * 使用 CSS 渐变跟随鼠标位置，无 canvas 开销。
 */
export function TargetCursor() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let rafId: number
    let mx = -1000
    let my = -1000

    const onMove = (e: MouseEvent) => {
      mx = e.clientX
      my = e.clientY
    }

    const animate = () => {
      el.style.setProperty('--cx', `${mx}px`)
      el.style.setProperty('--cy', `${my}px`)
      rafId = requestAnimationFrame(animate)
    }

    window.addEventListener('mousemove', onMove)
    rafId = requestAnimationFrame(animate)

    return () => {
      window.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(rafId)
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999]"
      style={{
        background:
          'radial-gradient(300px at var(--cx, -1000px) var(--cy, -1000px), rgba(51,112,255,0.04), transparent 70%)',
      }}
    />
  )
}

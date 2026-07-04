'use client'

import { useEffect, useRef } from 'react'

/**
 * Aurora — CSS 驱动的极光背景 overlay。
 * 无 WebGL/ogl 依赖，纯 CSS @keyframes + blur + opacity 模拟。
 */
export function Aurora({
  className = '',
}: {
  className?: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // 用 CSS 动画驱动 orb 层的位置
    const layers = root.querySelectorAll<HTMLElement>('[data-aurora-orb]')
    layers.forEach((el, i) => {
      const x = [0, 33, 66, -20][i % 4]
      const y = [0, -15, 10, 25][i % 4]
      el.style.setProperty('--ax', `${x}%`)
      el.style.setProperty('--ay', `${y}%`)
    })
  }, [])

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      suppressHydrationWarning
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <style>{`
        @keyframes aurora-drift {
          0%   { transform: translate(0%, 0%) scale(1) rotate(0deg); opacity: 0.4; }
          25%  { transform: translate(-8%, 5%) scale(1.12) rotate(3deg); opacity: 0.55; }
          50%  { transform: translate(4%, -6%) scale(0.92) rotate(-2deg); opacity: 0.45; }
          75%  { transform: translate(-3%, 8%) scale(1.06) rotate(4deg); opacity: 0.5; }
          100% { transform: translate(0%, 0%) scale(1) rotate(0deg); opacity: 0.4; }
        }
        .aurora-layer {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          mix-blend-mode: screen;
          animation: aurora-drift 18s ease-in-out infinite;
        }
        .aurora-layer:nth-child(1) {
          width: 50%;
          height: 55%;
          left: 10%;
          top: 5%;
          background: radial-gradient(circle, rgba(81,39,255,0.25), transparent 70%);
          animation-duration: 22s;
          animation-delay: -2s;
        }
        .aurora-layer:nth-child(2) {
          width: 40%;
          height: 45%;
          right: 5%;
          bottom: 10%;
          background: radial-gradient(circle, rgba(124,255,103,0.15), transparent 70%);
          animation-duration: 26s;
          animation-delay: -6s;
        }
        .aurora-layer:nth-child(3) {
          width: 35%;
          height: 40%;
          left: 30%;
          top: 30%;
          background: radial-gradient(circle, rgba(0,150,255,0.18), transparent 70%);
          animation-duration: 20s;
          animation-delay: -10s;
        }
        .aurora-layer:nth-child(4) {
          width: 45%;
          height: 50%;
          right: 15%;
          top: 40%;
          background: radial-gradient(circle, rgba(255,100,180,0.10), transparent 70%);
          animation-duration: 24s;
          animation-delay: -14s;
        }
      `}</style>
      <div data-aurora-orb className="aurora-layer" />
      <div data-aurora-orb className="aurora-layer" />
      <div data-aurora-orb className="aurora-layer" />
      <div data-aurora-orb className="aurora-layer" />
    </div>
  )
}

'use client'

import { useEffect, useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import { Aurora } from '@/components/aurora'
import { Noise } from '@/components/noise'

gsap.registerPlugin(useGSAP)

export type WorkspaceFrameProps = {
  children: import('react').ReactNode
}

export function WorkspaceFrame({ children }: WorkspaceFrameProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const surfaces = root.querySelectorAll<HTMLElement>(
        '[data-motion-surface]:not([data-motion-surface="sidebar"])',
      )
      const glow = root.querySelector<HTMLElement>('[data-motion-glow]')
      const grid = root.querySelector<HTMLElement>('[data-motion-grid]')
      const orbA = root.querySelector<HTMLElement>('[data-motion-orb="a"]')
      const orbB = root.querySelector<HTMLElement>('[data-motion-orb="b"]')

      const tl = gsap.timeline({
        defaults: { ease: 'power2.out' },
      })

      if (glow) {
        tl.fromTo(
          glow,
          { opacity: 0, scale: 0.98 },
          { opacity: 1, scale: 1, duration: 0.9 },
          0,
        )
        tl.to(
          glow,
          {
            x: 12,
            y: -6,
            duration: 8,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          },
          0,
        )
      }

      if (grid) {
        tl.fromTo(grid, { opacity: 0 }, { opacity: 1, duration: 0.7 }, 0.05)
        gsap.to(grid, {
          backgroundPositionY: '64px',
          duration: 24,
          ease: 'none',
          repeat: -1,
        })
      }

      if (orbA && orbB) {
        tl.fromTo(
          [orbA, orbB],
          { opacity: 0, scale: 0.85, filter: 'blur(40px)' },
          { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.1, stagger: 0.12 },
          0,
        )
        // Orb A — 较大且缓慢的漂移
        tl.to(
          orbA,
          {
            x: 48,
            y: -32,
            scale: 1.08,
            duration: 14,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          },
          0,
        )
        // Orb B — 更小的快速漂移，不同相位
        tl.to(
          orbB,
          {
            x: -42,
            y: 28,
            scale: 0.92,
            duration: 18,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          },
          0,
        )
      }

      // 可见表面的入场动画
      if (surfaces.length > 0) {
        tl.fromTo(
          surfaces,
          { opacity: 0, y: 12, filter: 'blur(8px)' },
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.5,
            stagger: 0.06,
            ease: 'back.out(1.4)',
          },
          0.05,
        )
      }
    },
    { scope: rootRef },
  )

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const reducer = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!reducer.matches) return
    root.querySelectorAll<HTMLElement>('[data-motion-surface], [data-motion-glow]').forEach((el) => {
      el.style.opacity = '1'
      el.style.transform = 'none'
      el.style.filter = 'none'
    })
  }, [])

  return (
    <div
      ref={rootRef}
      suppressHydrationWarning
      className="app-canvas flex h-dvh min-h-0 flex-col overflow-hidden bg-background text-foreground"
    >
      <div data-motion-glow className="workspace-glow" aria-hidden="true" />
      <Aurora />
      <Noise />
      {/* 额外辉光层 — 更柔和的大气辉光 */}
      <div
        aria-hidden="true"
        suppressHydrationWarning
        className="pointer-events-none absolute inset-0 opacity-30 mix-blend-overlay"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 20% 10%, rgba(51,112,255,0.12), transparent), radial-gradient(ellipse 60% 40% at 80% 80%, rgba(94,210,255,0.08), transparent)',
        }}
      />
      <div
        data-motion-grid
        aria-hidden="true"
        suppressHydrationWarning
        className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.06) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 18%, rgba(0,0,0,0.85) 82%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 18%, rgba(0,0,0,0.85) 82%, rgba(0,0,0,0) 100%)',
        }}
      />
      <div
        data-motion-orb="a"
        aria-hidden="true"
        suppressHydrationWarning
        className="pointer-events-none absolute left-[4%] top-[12%] h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(51,112,255,0.18),rgba(51,112,255,0)_70%)] blur-3xl"
      />
      <div
        data-motion-orb="b"
        aria-hidden="true"
        suppressHydrationWarning
        className="pointer-events-none absolute right-[7%] top-[22%] h-52 w-52 rounded-full bg-[radial-gradient(circle,rgba(94,210,255,0.16),rgba(94,210,255,0)_70%)] blur-3xl"
      />
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  )
}

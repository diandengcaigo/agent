'use client'

import { useEffect, useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

gsap.registerPlugin(useGSAP)

type WorkspaceFrameProps = {
  children: import('react').ReactNode
}

export function WorkspaceFrame({ children }: WorkspaceFrameProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const surfaces = root.querySelectorAll<HTMLElement>('[data-motion-surface]')
      const glow = root.querySelector<HTMLElement>('[data-motion-glow]')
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

      if (orbA && orbB) {
        tl.fromTo(
          [orbA, orbB],
          { opacity: 0, scale: 0.85, filter: 'blur(40px)' },
          { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.1, stagger: 0.12 },
          0,
        )
        tl.to(
          orbA,
          {
            x: 32,
            y: 22,
            duration: 10,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          },
          0,
        )
        tl.to(
          orbB,
          {
            x: -28,
            y: 18,
            duration: 12,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          },
          0,
        )
      }

      tl.fromTo(
        surfaces,
        { opacity: 0, y: 10, filter: 'blur(8px)' },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.6,
          stagger: 0.08,
        },
        0.05,
      )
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
    <div ref={rootRef} className="app-canvas h-dvh overflow-hidden bg-background p-3 text-foreground">
      <div data-motion-glow className="workspace-glow" aria-hidden="true" />
      <div
        data-motion-orb="a"
        aria-hidden="true"
        className="pointer-events-none absolute left-[4%] top-[12%] h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(51,112,255,0.18),rgba(51,112,255,0)_70%)] blur-3xl"
      />
      <div
        data-motion-orb="b"
        aria-hidden="true"
        className="pointer-events-none absolute right-[7%] top-[22%] h-52 w-52 rounded-full bg-[radial-gradient(circle,rgba(94,210,255,0.16),rgba(94,210,255,0)_70%)] blur-3xl"
      />
      <div className="surface-panel-strong relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-[28px]">
        {children}
      </div>
    </div>
  )
}

'use client'

import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { type ReactNode, useRef } from 'react'

gsap.registerPlugin(useGSAP)

export function OpsFrame({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return
      }

      const tl = gsap.timeline({ defaults: { ease: 'power2.out' } })
      const grid = rootRef.current?.querySelector<HTMLElement>('[data-ops-grid]')
      const orbA = rootRef.current?.querySelector<HTMLElement>('[data-ops-orb-a]')
      const orbB = rootRef.current?.querySelector<HTMLElement>('[data-ops-orb-b]')

      tl.fromTo(
        '[data-ops-reveal]',
        { opacity: 0, y: 18, filter: 'blur(10px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.55, stagger: 0.08 },
      )
      tl.fromTo(
        '[data-ops-surface]',
        { opacity: 0, y: 22, scale: 0.985 },
        { opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.06 },
        '<0.08',
      )

      if (grid) {
        tl.fromTo(grid, { opacity: 0 }, { opacity: 1, duration: 0.65 }, 0.04)
        gsap.to(grid, {
          backgroundPositionY: '72px',
          duration: 26,
          ease: 'none',
          repeat: -1,
        })
      }

      if (orbA) {
        gsap.to(orbA, {
          x: 18,
          y: -12,
          scale: 1.05,
          duration: 10,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      }

      if (orbB) {
        gsap.to(orbB, {
          x: -16,
          y: 14,
          scale: 0.96,
          duration: 12,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      }
    },
    { scope: rootRef },
  )

  return (
    <div ref={rootRef} className={`app-canvas min-h-screen overflow-hidden ${className}`}>
      <div className="workspace-glow" aria-hidden="true" />
      <div
        data-ops-grid
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.07) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 16%, rgba(0,0,0,0.85) 84%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 16%, rgba(0,0,0,0.85) 84%, rgba(0,0,0,0) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_15%,rgba(51,112,255,0.08),transparent_26%),radial-gradient(circle_at_90%_8%,rgba(78,179,255,0.07),transparent_22%),radial-gradient(circle_at_50%_70%,rgba(168,85,247,0.05),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.45),transparent_18%,transparent_82%,rgba(15,23,42,0.03))] dark:bg-[radial-gradient(circle_at_10%_15%,rgba(51,112,255,0.16),transparent_26%),radial-gradient(circle_at_90%_8%,rgba(78,179,255,0.13),transparent_22%),radial-gradient(circle_at_50%_70%,rgba(168,85,247,0.09),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.02),transparent_22%,transparent_82%,rgba(0,0,0,0.14))]"
      />
      <div
        aria-hidden="true"
        data-ops-orb-a
        className="pointer-events-none absolute left-[6%] top-[18%] h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(51,112,255,0.12),rgba(51,112,255,0)_72%)] blur-3xl dark:bg-[radial-gradient(circle,rgba(51,112,255,0.22),rgba(51,112,255,0)_72%)]"
      />
      <div
        aria-hidden="true"
        data-ops-orb-b
        className="pointer-events-none absolute right-[8%] top-[10%] h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(94,210,255,0.11),rgba(94,210,255,0)_70%)] blur-3xl dark:bg-[radial-gradient(circle,rgba(94,210,255,0.2),rgba(94,210,255,0)_70%)]"
      />
      <div className="relative z-10">{children}</div>
    </div>
  )
}

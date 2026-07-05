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
    },
    { scope: rootRef },
  )

  return (
    <div ref={rootRef} className={`app-canvas min-h-screen overflow-hidden ${className}`}>
      <div className="workspace-glow" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_15%,rgba(51,112,255,0.08),transparent_26%),radial-gradient(circle_at_90%_8%,rgba(78,179,255,0.07),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.45),transparent_18%,transparent_82%,rgba(15,23,42,0.03))] dark:bg-[radial-gradient(circle_at_10%_15%,rgba(51,112,255,0.16),transparent_26%),radial-gradient(circle_at_90%_8%,rgba(78,179,255,0.13),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.02),transparent_22%,transparent_82%,rgba(0,0,0,0.14))]"
      />
      <div className="relative z-10">{children}</div>
    </div>
  )
}

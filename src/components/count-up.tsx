'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * CountUp — 数字滚动动画（类似 react-bits CountUp）。
 * 在元素进入视口时触发计数动画。
 */
export function CountUp({
  end,
  duration = 1500,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = '',
  threshold = 0.3,
}: {
  end: number
  duration?: number
  decimals?: number
  prefix?: string
  suffix?: string
  className?: string
  threshold?: number
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const mountedRef = useRef(true)
  const [count, setCount] = useState(0)
  const [started, setStarted] = useState(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started) {
          if (mountedRef.current) {
            setStarted(true)
          }
          observer.disconnect()
        }
      },
      { threshold }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [threshold, started])

  useEffect(() => {
    if (!started) return
    const startTime = performance.now()
    let rafId: number

    const update = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3)
      if (mountedRef.current) {
        setCount(eased * end)
      }
      if (progress < 1) {
        rafId = requestAnimationFrame(update)
      }
    }
    rafId = requestAnimationFrame(update)
    return () => cancelAnimationFrame(rafId)
  }, [started, end, duration])

  return (
    <span ref={ref} className={className}>
      {prefix}
      {count.toFixed(decimals)}
      {suffix}
    </span>
  )
}

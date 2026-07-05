'use client'

import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

/**
 * AnimatedList — 子项 enter/exit 动画列表容器（react-bits AnimatedList 模式）。
 * 子项新增时自动播放入场动画。
 */
type AnimatedListProps = {
  children: ReactNode[]
  className?: string
}

export function AnimatedList({ children, className = '' }: AnimatedListProps) {
  const prevCount = useRef(children.length)
  const [animating, setAnimating] = useState<Set<number>>(new Set())
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (children.length > prevCount.current) {
      // 新增了子项
      const newIdx = children.length - 1
      if (mountedRef.current) {
        setAnimating((prev) => new Set(prev).add(newIdx))
      }
      const timer = setTimeout(() => {
        if (mountedRef.current) {
          setAnimating((prev) => {
            const next = new Set(prev)
            next.delete(newIdx)
            return next
          })
        }
      }, 400)
      prevCount.current = children.length
      return () => clearTimeout(timer)
    }
    prevCount.current = children.length
  }, [children.length])

  return (
    <div className={className}>
      {children.map((child, i) => (
        <div
          key={i}
          className={
            animating.has(i)
              ? 'animate-list-enter'
              : ''
          }
          style={{
            animation: animating.has(i)
              ? 'listEnter 360ms cubic-bezier(0.16, 1, 0.3, 1) forwards'
              : undefined,
          }}
        >
          {child}
        </div>
      ))}
      <style>{`
        @keyframes listEnter {
          0% { opacity: 0; transform: translateY(10px) scale(0.97); filter: blur(4px); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
      `}</style>
    </div>
  )
}

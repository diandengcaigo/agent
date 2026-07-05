'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * AnimatedTitle — 逐字符/逐词文字入场动画。
 *
 * 参考 react-bits SplitText / BlurText 的模式，纯 CSS 驱动，无额外依赖。
 * 在 prefers-reduced-motion 模式下立即显示完整文本。
 */
type AnimatedTitleProps = {
  text: string
  as?: 'h1' | 'h2' | 'h3' | 'span'
  className?: string
  /** 每个字符的延迟增量（ms） */
  stagger?: number
  /** 动画模式：'chars' 逐字符 / 'words' 逐词 */
  mode?: 'chars' | 'words'
}

export function AnimatedTitle({
  text,
  as: Tag = 'h2',
  className = '',
  stagger = 40,
  mode = 'chars',
}: AnimatedTitleProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  if (reduced) {
    return <Tag className={className}>{text}</Tag>
  }

  const parts = mode === 'chars' ? text.split('') : text.split(' ')

  return (
    <Tag className={className} aria-label={text}>
      <span className="inline-flex flex-wrap">
        {parts.map((part, i) => (
          <span
            key={`${part}-${i}`}
            ref={(el) => {
              if (!el) return
              el.style.setProperty('--i', String(i))
            }}
            className="inline-block animate-char-reveal"
            style={{
              animationDelay: `${i * stagger}ms`,
              opacity: 0,
              animation: `charReveal 360ms ease-out ${i * stagger}ms forwards`,
            }}
          >
            {mode === 'words' && i > 0 ? '\u00A0' : ''}
            {part}
          </span>
        ))}
      </span>
      <style>{`
        @keyframes charReveal {
          0% {
            opacity: 0;
            transform: translateY(8px) scale(0.96);
            filter: blur(6px);
          }
          60% {
            opacity: 1;
            transform: translateY(-1px) scale(1.01);
            filter: blur(0);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
            filter: blur(0);
          }
        }
      `}</style>
    </Tag>
  )
}

'use client'

/**
 * ShinyText — 闪烁光泽文字（类似 react-bits ShinyText）。
 * 纯 CSS mask-image 驱动，无 JS 开销。
 */
export function ShinyText({
  children,
  className = '',
  disabled = false,
  speed = 5,
  shimmerWidth = 6,
}: {
  children: React.ReactNode
  className?: string
  disabled?: boolean
  speed?: number
  shimmerWidth?: number
}) {
  return (
    <span
      className={`relative inline-block ${disabled ? '' : 'animate-shimmer'} ${className}`}
      style={{
        WebkitMaskImage: disabled
          ? undefined
          : `linear-gradient(110deg, #000 0%, #000 ${shimmerWidth * 0.3}%, transparent ${shimmerWidth * 0.3 + 5}%, transparent ${shimmerWidth * 0.8}%, #000 ${shimmerWidth * 0.8}%, #000 100%)`,
        maskImage: disabled
          ? undefined
          : `linear-gradient(110deg, #000 0%, #000 ${shimmerWidth * 0.3}%, transparent ${shimmerWidth * 0.3 + 5}%, transparent ${shimmerWidth * 0.8}%, #000 ${shimmerWidth * 0.8}%, #000 100%)`,
        WebkitMaskSize: disabled ? undefined : `${shimmerWidth * 1.5}rem 100%`,
        maskSize: disabled ? undefined : `${shimmerWidth * 1.5}rem 100%`,
        WebkitMaskRepeat: disabled ? undefined : 'no-repeat',
        maskRepeat: disabled ? undefined : 'no-repeat',
      }}
    >
      {children}
      {!disabled && (
        <style>{`
          @keyframes shimmer-move {
            0% { mask-position: -${shimmerWidth * 1.5}rem 0; -webkit-mask-position: -${shimmerWidth * 1.5}rem 0; }
            100% { mask-position: calc(100% + ${shimmerWidth * 1.5}rem) 0; -webkit-mask-position: calc(100% + ${shimmerWidth * 1.5}rem) 0; }
          }
          .animate-shimmer {
            animation: shimmer-move ${speed}s ease-in-out infinite;
          }
        `}</style>
      )}
    </span>
  )
}

'use client'

/**
 * GradientText — 渐变文字组件。
 * 纯 CSS，复制 react-bits GradientText 模式。
 */
export function GradientText({
  children,
  className = '',
  colors = ['#3370FF', '#5ED2FF', '#A855F7', '#3370FF'],
  animate = true,
}: {
  children: React.ReactNode
  className?: string
  colors?: string[]
  animate?: boolean
}) {
  const gradient = `linear-gradient(135deg, ${colors.join(', ')})`
  return (
    <span
      className={`inline-block bg-clip-text text-transparent ${animate ? 'animate-gradient-shift' : ''} ${className}`}
      style={{ backgroundImage: gradient, backgroundSize: animate ? '200% 200%' : '100% 100%' }}
    >
      {children}
      {animate && (
        <style>{`
          @keyframes gradient-shift {
            0%, 100% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
          }
          .animate-gradient-shift {
            animation: gradient-shift 4s ease-in-out infinite;
          }
        `}</style>
      )}
    </span>
  )
}

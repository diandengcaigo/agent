import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'V6 - AgentHub',
}

export default function V6Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

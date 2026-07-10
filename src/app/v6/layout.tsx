import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'V6.0 GA - AgentHub',
  description: 'AgentHub V6 release control center and GA readiness surface.',
}

export default function V6Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

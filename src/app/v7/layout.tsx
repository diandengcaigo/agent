import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'V7.0 GA - AgentHub',
  description: 'AgentHub V7 release and customer-delivery control center.',
}

export default function V7Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

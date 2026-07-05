import type { Metadata } from 'next'
import { Toaster } from 'sonner'

import { GlobalSearch } from '@/components/global-search'
import { TargetCursor } from '@/components/target-cursor'
import { StreamProvider } from '@/components/stream-provider'
import { TargetCursor } from '@/components/target-cursor'
import { ThemeProvider } from '@/components/theme-provider'

import './globals.css'

export const metadata: Metadata = {
  title: 'AgentHub',
  description: '多 Agent 协作平台',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="zh-CN"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <body className="h-screen overflow-hidden bg-background text-foreground" suppressHydrationWarning>
        <ThemeProvider>
          <StreamProvider>{children}</StreamProvider>
        </ThemeProvider>
        <Toaster
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{
            style: { borderRadius: '16px', backdropFilter: 'blur(14px)' },
            duration: 4000,
          }}
        />
        <TargetCursor />
        <GlobalSearch />
      </body>
    </html>
  )
}

import type { Metadata, Viewport } from 'next'

import { GlobalSearch } from '@/components/global-search'
import { TargetCursor } from '@/components/target-cursor'
import { StreamProvider } from '@/components/stream-provider'
import { ThemeProvider } from '@/components/theme-provider'

import './globals.css'

export const metadata: Metadata = {
  title: 'AgentHub',
  description: '多 Agent 协作平台',
  manifest: '/manifest.json',
  other: {
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#d7a84f',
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
      <body className="min-h-screen overflow-x-hidden bg-background text-foreground" suppressHydrationWarning>
        <ThemeProvider>
          <StreamProvider>{children}</StreamProvider>
        </ThemeProvider>
        <TargetCursor />
        <GlobalSearch />
      </body>
    </html>
  )
}

import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'

vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'x-org-id': 'org-wp11',
      'x-org-role': 'admin',
    }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}))

import V8FederationPage from './page'

describe('/v8/federation page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a controlled locked gate when federation is disabled', async () => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()

    const element = await V8FederationPage({})
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Federation route is locked')
    expect(html).toContain('v8.federation.enabled')
    expect(html).toContain('OFF')
  })
})

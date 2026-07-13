import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'

const commercializationMocks = vi.hoisted(() => ({
  getCommercializationView: vi.fn(),
  listProjectWorkspaceItems: vi.fn(),
}))

vi.mock('@/server/v8/commercialization', () => ({
  getCommercializationView: commercializationMocks.getCommercializationView,
}))

vi.mock('@/server/project-workspace', () => ({
  listProjectWorkspaceItems: commercializationMocks.listProjectWorkspaceItems,
}))

vi.mock('../v8-write-panels', () => ({
  CommercializationOpsPanel: () => <div data-testid="commercialization-ops" />,
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}))

import V8CommercializationPage from './page'

describe('/v8/commercialization page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a controlled locked gate when the feature is disabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    resetV8FeatureFlags()

    commercializationMocks.listProjectWorkspaceItems.mockResolvedValue([
      {
        project: {
          id: 'proj-commercialization',
          ownerId: 'org-commercialization',
          name: 'Commercialization POC',
        },
      },
    ])

    const element = await V8CommercializationPage({})
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Commercialization route is locked')
    expect(html).toContain('v8.commercialization.enabled')
    expect(html).toContain('v8.commercialization.writes')
    expect(html).toContain('OFF')
    expect(commercializationMocks.getCommercializationView).not.toHaveBeenCalled()
  })
})

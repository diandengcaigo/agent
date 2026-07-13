import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'

const dbMocks = vi.hoisted(() => ({
  findMany: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    query: {
      agentSkills: {
        findMany: dbMocks.findMany,
      },
    },
  },
  schema: {
    agentSkills: {
      updatedAt: 'updatedAt',
    },
  },
}))

vi.mock('../v8-write-panels', () => ({
  SkillRegistryOpsPanel: () => <div data-testid="skill-registry-ops" />,
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}))

import V8SkillsPage from './page'

describe('/v8/skills page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a controlled locked gate when the feature is disabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    resetV8FeatureFlags()

    const element = await V8SkillsPage()
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Skill route is locked')
    expect(html).toContain('v8.skills.enabled')
    expect(html).toContain('OFF')
    expect(dbMocks.findMany).not.toHaveBeenCalled()
  })
})

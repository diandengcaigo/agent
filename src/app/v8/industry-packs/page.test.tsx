import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { resetV8FeatureFlags } from '@/config/v8-features'

const industryPackMocks = vi.hoisted(() => ({
  listIndustryPackCatalogView: vi.fn(),
  validateIndustryPackInstallation: vi.fn(),
}))

vi.mock('@/server/v8/industry-packs', () => ({
  listIndustryPackCatalogView: industryPackMocks.listIndustryPackCatalogView,
  validateIndustryPackInstallation: industryPackMocks.validateIndustryPackInstallation,
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}))

import V8IndustryPacksPage from './page'

describe('/v8/industry-packs page', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
    vi.clearAllMocks()
  })

  it('shows a controlled locked gate when the feature is disabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = ''
    resetV8FeatureFlags()

    industryPackMocks.listIndustryPackCatalogView.mockResolvedValue({
      catalog: [
        {
          id: 'add-industry-packs:software-delivery-pack',
          slug: 'software-delivery-pack',
          name: 'Software Delivery Pack',
          industry: 'software-delivery',
          description: 'Built-in software delivery pack.',
          publisher: 'AgentHub Built-in Packs',
          latestVersion: '1.0.0',
          status: 'ACTIVE',
          installMode: 'builtin',
          manifestHash: 'manifest-hash',
          checksum: 'checksum',
          requiredCapabilities: [],
          components: [],
          evidenceRefs: [],
          templateRoute: '/projects/new?template=software-delivery-pack',
          recommendedProjectName: 'Software Delivery Pack Pilot',
          recommendedProjectGoal: 'Validate the built-in software delivery pack.',
          installPlan: 'Validate then install.',
          outOfScope: [],
        },
      ],
      installations: [],
    })
    industryPackMocks.validateIndustryPackInstallation.mockReturnValue({
      status: 'PASS',
      packId: 'add-industry-packs:software-delivery-pack',
      packSlug: 'software-delivery-pack',
      packVersion: '1.0.0',
      organizationId: 'local-user',
      role: 'member',
      governance: {
        capabilityFamily: 'pack',
        sourceType: 'builtin',
        sourceId: 'software-delivery-pack',
        sourceVersion: '1.0.0',
        targetOrganizationId: 'local-user',
        targetRole: 'member',
        compatibility: {
          status: 'PASS',
          checks: [],
          warnings: [],
        },
        permissionSummary: {
          requiredRole: 'member',
          currentRole: 'member',
          canMutate: true,
          message: 'Role member may review and mutate pack capabilities.',
        },
        provenanceRef: 'pack:software-delivery-pack#1.0.0',
        rollbackRef: 'pack:software-delivery-pack@1.0.0:rollback',
        sourceRefs: ['component:template'],
      },
      checks: [],
      warnings: [],
      evidenceRefs: [],
      installationPlan: 'Validate then install.',
      targetProjectTemplate: 'Software Delivery Pack Pilot',
    })

    const element = await V8IndustryPacksPage({})
    const html = renderToStaticMarkup(element)

    expect(html).toContain('Industry packs route is locked')
    expect(html).toContain('v8.industryPacks.enabled')
    expect(html).toContain('OFF')
  })
})

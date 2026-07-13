import { ProjectCreateWizard } from '@/components/project-create-wizard'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { db, schema } from '@/db/client'
import { desc } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

export default async function ProjectNewPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}) {
  const conversations = await db.query.conversations.findMany({
    orderBy: [desc(schema.conversations.updatedAt)],
  })
  const params = searchParams ? await searchParams : {}
  const template = typeof params.template === 'string' ? params.template : ''
  const industryPackId = typeof params.industryPackId === 'string' ? params.industryPackId : ''
  const isSoftwareDeliveryPack = template === 'software-delivery-pack' || industryPackId === 'add-industry-packs:software-delivery-pack'

  return (
    <main className="min-h-screen overflow-y-auto bg-gradient-to-b from-background via-muted/10 to-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Create project</CardTitle>
            <CardDescription>
              用一个明确的项目入口替代散落在会话和管理页里的临时操作。
              {isSoftwareDeliveryPack ? ' 当前已从 Software Delivery Pack 预填。' : ''}
            </CardDescription>
          </CardHeader>
        </Card>
        <ProjectCreateWizard
          conversations={conversations.map((conversation) => ({
            id: conversation.id,
            title: conversation.title,
          }))}
          initialName={isSoftwareDeliveryPack ? 'Software Delivery Pack Pilot' : ''}
          initialGoal={
            isSoftwareDeliveryPack
              ? 'Validate the built-in software delivery pack by creating a pack-backed project with known guardrails, approval gates, and compliance hooks.'
              : ''
          }
          initialStylePreference={isSoftwareDeliveryPack ? 'Use the built-in software delivery pack defaults with clear, controlled UI states.' : ''}
          initialAcceptanceCriteria={
            isSoftwareDeliveryPack
              ? '1. The project is created from the pack template.\n2. Core approvals and compliance hooks are visible.\n3. The project can be reviewed from the new workspace surface.'
              : ''
          }
        />
      </div>
    </main>
  )
}

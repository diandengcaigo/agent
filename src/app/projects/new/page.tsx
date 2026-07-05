import { ProjectCreateWizard } from '@/components/project-create-wizard'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { db, schema } from '@/db/client'
import { desc } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

export default async function ProjectNewPage() {
  const conversations = await db.query.conversations.findMany({
    orderBy: [desc(schema.conversations.updatedAt)],
  })

  return (
    <main className="min-h-screen overflow-y-auto bg-gradient-to-b from-background via-muted/10 to-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Create project</CardTitle>
            <CardDescription>
              用一个明确的项目入口替代散落在会话和管理页里的临时操作。
            </CardDescription>
          </CardHeader>
        </Card>
        <ProjectCreateWizard
          conversations={conversations.map((conversation) => ({
            id: conversation.id,
            title: conversation.title,
          }))}
        />
      </div>
    </main>
  )
}

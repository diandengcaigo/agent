import Link from 'next/link'
import { desc, eq, inArray } from 'drizzle-orm'

import { ConsolePageShell } from '@/components/console-page-shell'
import { db, schema } from '@/db/client'
import { getProject } from '@/server/project-service'

type ProjectPageParams = {
  id: string
}

type ProjectArtifactRow = {
  id: string
  conversationId: string
  type: string
  title: string
  version: number
  parentArtifactId: string | null
  createdByAgentId: string
  createdAt: number
  content: unknown
}

export default async function ProjectArtifactsPage({
  params,
}: {
  params?: Promise<ProjectPageParams>
}) {
  const resolvedParams = params ? await params : { id: 'unknown' }
  const projectId = resolvedParams.id
  const project = await getProject(projectId)

  if (!project) {
    return (
      <ConsolePageShell
        eyebrow="Projects"
        title={`Artifacts not found · ${projectId}`}
        description="The requested project does not exist."
        metrics={[
          { label: 'Project id', value: projectId, detail: 'Unknown project' },
          { label: 'Artifacts', value: 'Missing', detail: 'No project context available.' },
          { label: 'Versions', value: '0', detail: 'No artifact context available.' },
          { label: 'Preview', value: 'Missing', detail: 'Create or select a valid project id.' },
        ]}
        actions={[{ href: '/management/paac', label: 'Back to PAAC management', tone: 'primary' }]}
        chips={['artifacts', 'missing']}
      >
        <div className="rounded-[18px] border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
          No project was found for <code className="rounded bg-muted px-1.5 py-0.5">{projectId}</code>.
        </div>
      </ConsolePageShell>
    )
  }

  const conversations = await db.query.conversations.findMany({
    where: eq(schema.conversations.projectId, projectId),
  })
  const conversationIds = conversations.map((conversation) => conversation.id)
  const conversationTitleById = new Map(conversations.map((conversation) => [conversation.id, conversation.title]))

  const artifacts: ProjectArtifactRow[] =
    conversationIds.length > 0
      ? await db
          .select({
            id: schema.artifacts.id,
            conversationId: schema.artifacts.conversationId,
            type: schema.artifacts.type,
            title: schema.artifacts.title,
            version: schema.artifacts.version,
            parentArtifactId: schema.artifacts.parentArtifactId,
            createdByAgentId: schema.artifacts.createdByAgentId,
            createdAt: schema.artifacts.createdAt,
            content: schema.artifacts.content,
          })
          .from(schema.artifacts)
          .where(inArray(schema.artifacts.conversationId, conversationIds))
          .orderBy(desc(schema.artifacts.createdAt))
      : []

  const latestArtifact = artifacts[0] ?? null
  const versionedCount = artifacts.filter((artifact) => artifact.parentArtifactId !== null).length

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${project.name} artifacts`}
      description="Browse the latest project artifacts, version chains, and preview payloads."
      metrics={[
        { label: 'Artifacts', value: String(artifacts.length), detail: 'Project-scoped artifact rows' },
        { label: 'Versions', value: String(versionedCount), detail: 'Artifact rows with a parent version' },
        { label: 'Latest', value: latestArtifact?.title ?? 'None', detail: latestArtifact ? `${latestArtifact.type} · v${latestArtifact.version}` : 'No artifact rows yet' },
        { label: 'Conversations', value: String(conversations.length), detail: 'Project conversations contributing artifacts' },
      ]}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/run-review`, label: 'Open run review' },
        { href: `/projects/${encodeURIComponent(projectId)}/diff-review`, label: 'Open diff review' },
        { href: `/projects/${encodeURIComponent(projectId)}/workspace`, label: 'Open workspace' },
        { href: `/projects/${encodeURIComponent(projectId)}/worker-console`, label: 'Open worker console' },
        { href: `/projects/${encodeURIComponent(projectId)}/task-results`, label: 'Open task results' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/api/artifacts`, label: 'Artifacts JSON' },
      ]}
      jumpLinks={[
        { href: '#latest', label: 'Latest' },
        { href: '#list', label: 'List' },
        { href: '#versions', label: 'Versions' },
      ]}
      chips={['artifacts', 'versions', 'preview', 'project scoped']}
      note="This page keeps artifact browsing tied to the project conversation(s) that produced the rows."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="latest" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Latest artifact</div>
          {latestArtifact ? (
            <>
              <div className="mt-2 text-lg font-semibold">{latestArtifact.title}</div>
              <div className="mt-1 text-sm text-muted-foreground">
                {latestArtifact.type} · v{latestArtifact.version} · {conversationTitleById.get(latestArtifact.conversationId) ?? latestArtifact.conversationId}
              </div>
              <dl className="mt-4 grid gap-2 text-sm text-muted-foreground">
                <div className="flex items-center justify-between gap-3">
                  <dt>Artifact id</dt>
                  <dd className="text-right text-foreground">{latestArtifact.id}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt>Created by</dt>
                  <dd className="text-right text-foreground">{latestArtifact.createdByAgentId}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt>Created at</dt>
                  <dd className="text-right text-foreground">{new Date(latestArtifact.createdAt).toLocaleString()}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/api/artifacts/${encodeURIComponent(latestArtifact.id)}/preview`}
                  className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Preview JSON
                </Link>
                <Link
                  href={`/projects/${encodeURIComponent(projectId)}/run-review`}
                  className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Run review
                </Link>
                <Link
                  href={`/projects/${encodeURIComponent(projectId)}/diff-review`}
                  className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Diff review
                </Link>
                <Link
                  href={`/api/artifacts/${encodeURIComponent(latestArtifact.id)}/export`}
                  className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Export
                </Link>
                <Link
                  href={`/api/artifacts/${encodeURIComponent(latestArtifact.id)}/versions`}
                  className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                >
                  Versions JSON
                </Link>
              </div>
            </>
          ) : (
            <div className="mt-3 rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
              No artifacts have been stored for this project yet.
            </div>
          )}
        </section>

        <section id="versions" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Preview</div>
          <div className="mt-2 text-lg font-semibold">Latest stored payload</div>
          <pre className="mt-4 max-h-[24rem] overflow-auto rounded-2xl bg-muted/40 p-4 text-[11px] leading-5 text-foreground">
            {latestArtifact ? JSON.stringify(latestArtifact.content, null, 2) : 'No artifact content available.'}
          </pre>
        </section>
      </div>

      <section id="list" className="mt-4 rounded-[18px] border border-border/60 bg-background/70 p-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Artifact list</div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {artifacts.length > 0 ? (
            artifacts.map((artifact) => (
              <article key={artifact.id} className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">{artifact.title}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {artifact.type} · v{artifact.version}
                    </div>
                  </div>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-primary">
                    {artifact.conversationId === project.primaryConversationId ? 'primary' : 'project'}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {conversationTitleById.get(artifact.conversationId) ?? artifact.conversationId}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{new Date(artifact.createdAt).toLocaleString()}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/api/artifacts/${encodeURIComponent(artifact.id)}/preview`}
                    className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Preview
                  </Link>
                  <Link
                    href={`/projects/${encodeURIComponent(projectId)}/run-review`}
                    className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Run review
                  </Link>
                  <Link
                    href={`/api/artifacts/${encodeURIComponent(artifact.id)}/versions`}
                    className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Versions
                  </Link>
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
              No artifacts to list.
            </div>
          )}
        </div>
      </section>
    </ConsolePageShell>
  )
}

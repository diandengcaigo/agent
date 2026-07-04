import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { ArrowRight, Compass, FileText, Sparkles } from 'lucide-react'
import Link from 'next/link'

import { ConsolePageShell } from '@/components/console-page-shell'
import { notFound, redirect } from 'next/navigation'

import { Markdown } from '@/components/markdown'

const DOCS_ROOT = path.resolve(process.cwd(), 'docs')

type DocsParams = {
  slug?: string[]
}

type DocEntry = {
  title: string
  path: string
  note: string
  summary: string
}

const DOCS: DocEntry[] = [
  {
    title: 'PAAC Diff Ledger',
    path: '/docs/paac-diff-ledger.md',
    note: '开放项总账',
    summary: '沉淀跨页面差异与对齐决策。',
  },
  {
    title: 'PAAC Boundary Lock',
    path: '/docs/paac-boundary-lock.md',
    note: '边界与不承诺',
    summary: '明确哪些内容应该留在专题页之外。',
  },
]

export default async function DocsPage({
  params,
}: {
  params?: Promise<DocsParams>
}) {
  const resolvedParams = params ? await params : {}
  const slug = resolvedParams.slug ?? []

  if (slug.length === 0) {
    return <DocsLanding />
  }

  const requestedPath = slug.join('/')

  if (requestedPath === 'paac-progress-home.md') {
    redirect('/management/paac')
  }

  if (requestedPath === 'paac-gap-registry.md') {
    redirect('/management/paac')
  }

  const filePath = resolveDocPath(requestedPath)
  if (!filePath) {
    notFound()
  }

  const source = readFileSync(filePath, 'utf8')
  const title = extractTitle(source) ?? path.basename(filePath)
  const relativePath = path.relative(DOCS_ROOT, filePath).replaceAll(path.sep, '/')
  const lastUpdated = extractUpdated(source)
  const currentDoc = DOCS.find((doc) => doc.path === `/${relativePath}`) ?? null
  const relatedDocs = DOCS.filter((doc) => doc.path !== `/${relativePath}`)

  return (
    <main className="h-screen overflow-y-auto bg-[radial-gradient(circle_at_top_left,rgba(51,112,255,0.08),transparent_24%),radial-gradient(circle_at_top_right,rgba(15,23,42,0.06),transparent_20%),linear-gradient(180deg,rgba(248,250,252,0.92),rgba(241,245,249,0.88))]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
        <ConsolePageShell
          eyebrow="Documentation"
          title={title}
          description={currentDoc?.summary ?? '直接打开仓库里的 Markdown 文档，保留阅读上下文和相关入口。'}
          metrics={[
            { label: 'Docs loaded', value: String(DOCS.length), detail: 'curated entry points' },
            { label: 'Related docs', value: String(relatedDocs.length), detail: 'quick follow-up routes' },
            { label: 'Reading mode', value: '1', detail: 'markdown + context rail' },
            { label: 'Last updated', value: lastUpdated ?? 'n/a', detail: 'source frontmatter scan' },
          ]}
          actions={[
            { href: '/docs', label: 'Docs home' },
            { href: '/management/paac', label: 'PAAC control' },
            { href: '/management', label: 'Management' },
          ]}
          jumpLinks={[
            { href: '#document-body', label: 'Document body' },
            { href: '#reading-path', label: 'Reading path' },
            { href: '#how-to-use', label: 'How to use' },
          ]}
          chips={['reading mode', 'related routes', relativePath]}
          note={`Source file: ${relativePath}. Keep the reading path visible so you can bounce back to execution routes without losing context.`}
          className="overflow-hidden rounded-[30px]"
        >
          <div className="surface-panel-soft rounded-[24px] p-4 text-sm leading-7 text-muted-foreground shadow-sm">
            Markdown-first reading with product-console context. The main exits stay visible so you can return to
            management or PAAC without losing the thread.
          </div>
        </ConsolePageShell>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <article id="document-body" className="surface-panel-strong overflow-hidden rounded-[30px] p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <Sparkles className="size-4 text-primary" />
                <span>Document body</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {currentDoc ? (
                  <Link href={currentDoc.path} className="surface-panel-soft rounded-full px-3 py-1.5 text-xs text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-primary/5 hover:text-foreground">
                    Open source file
                  </Link>
                ) : null}
              </div>
            </div>
            <Markdown className="max-w-none text-[15px] leading-7 text-foreground">
              {source}
            </Markdown>
          </article>

          <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
            <section id="reading-path" className="surface-panel-strong rounded-[28px] p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <Compass className="size-4 text-primary" />
                <span>Reading path</span>
              </div>
              <div className="mt-3 grid gap-2">
                {DOCS.map((doc) => (
                  <Link
                    key={doc.path}
                    href={doc.path}
                    className={`surface-panel-soft rounded-[22px] p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/5 ${
                      doc.path === `/${relativePath}` ? 'border-primary/30 bg-primary/5' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{doc.title}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{doc.summary}</div>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                    </div>
                    <div className="mt-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      {doc.note}
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            <section id="how-to-use" className="surface-panel-strong rounded-[28px] p-4 shadow-sm">
              <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">How to use</div>
              <div className="mt-3 grid gap-2">
                <TipRow title="先看控制台" body="先从 PAAC 控制台进入，建立当前任务上下文。" />
                <TipRow title="再看 Diff Ledger" body="通过差异总账对齐剩余项，再决定是否进入专题文档。" />
                <TipRow title="保留上下文" body="每个文档页都保留回到 management 的出口，便于继续操作。" />
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  )
}

function DocsLanding() {
  return (
    <main className="h-screen overflow-y-auto bg-[radial-gradient(circle_at_top_left,rgba(51,112,255,0.1),transparent_24%),radial-gradient(circle_at_top_right,rgba(15,23,42,0.06),transparent_20%),linear-gradient(180deg,rgba(248,250,252,0.92),rgba(241,245,249,0.88))]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
        <ConsolePageShell
          eyebrow="Documentation"
          title="PAAC 文档入口"
          description="这里直接打开仓库里的 Markdown 文档。优先从 management / PAAC 进入，再去专题文档。"
          metrics={[
            { label: 'Primary docs', value: String(DOCS.length), detail: 'curated entry points' },
            { label: 'Control surfaces', value: '2', detail: '/management and /management/paac' },
            { label: 'Route mode', value: '1', detail: 'markdown-first reading' },
            { label: 'User view', value: 'Yes', detail: 'task-oriented navigation' },
          ]}
          actions={[
            { href: '/management/paac', label: 'Open PAAC control', tone: 'primary' },
            { href: '/management', label: 'Management' },
            { href: '/audit', label: 'Audit' },
          ]}
          jumpLinks={[
            { href: '/docs/paac-diff-ledger.md', label: 'Diff ledger' },
          ]}
          chips={['PAAC knowledge base', 'markdown-first']}
          note="先回到控制台入口，再进入专题文档。这个入口属于阅读模式，但退出路径始终保留。"
          className="overflow-hidden rounded-[30px] lg:p-6"
        >
          <div className="surface-panel-soft rounded-[24px] p-4 text-sm leading-7 text-muted-foreground shadow-sm">
            优先从 management / PAAC 进入，再去专题文档。文档页不是静态目录，而是带出口的阅读模式。
          </div>
        </ConsolePageShell>

        <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="surface-panel-strong rounded-[28px] p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              <FileText className="size-4 text-primary" />
              <span>Start here</span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {DOCS.map((doc) => (
                <Link
                  key={doc.path}
                  href={doc.path}
                  className="surface-panel-soft rounded-[24px] p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/5"
                >
                  <div className="text-sm font-medium">{doc.title}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{doc.summary}</div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{doc.note}</span>
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="surface-panel-strong rounded-[28px] p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              <Compass className="size-4 text-primary" />
              <span>Recommended path</span>
            </div>
            <div className="mt-4 grid gap-3">
              <StepCard
                index="01"
                title="核对 Diff Ledger"
                body="确认剩余差异、处理顺序和当前阻塞点，再决定下一步改动。"
              />
              <StepCard
                index="02"
                title="回到 management 执行"
                body="当需要继续改 UI、跑校验或推进流程时，回到操作台继续。"
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

function StepCard({
  index,
  title,
  body,
}: {
  index: string
  title: string
  body: string
}) {
  return (
    <div className="surface-panel-soft rounded-[24px] p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[11px] uppercase tracking-[0.2em] text-primary">{index}</div>
        <ArrowRight className="size-4 text-muted-foreground" />
      </div>
      <div className="mt-3 text-sm font-medium">{title}</div>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
    </div>
  )
}

function TipRow({
  title,
  body,
}: {
  title: string
  body: string
}) {
  return (
    <div className="surface-panel-soft rounded-[20px] px-3 py-2.5 shadow-sm">
      <div className="text-sm font-medium">{title}</div>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
    </div>
  )
}

function resolveDocPath(requestedPath: string): string | null {
  const normalized = requestedPath.replaceAll('\\', '/').replace(/^\/+/, '')
  const filePath = path.resolve(DOCS_ROOT, normalized)
  const relative = path.relative(DOCS_ROOT, filePath)
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null
  if (!existsSync(filePath) || !filePath.toLowerCase().endsWith('.md')) return null
  return filePath
}

function extractTitle(source: string): string | null {
  const match = source.match(/^#\s+(.+)$/m)
  return match?.[1]?.trim() ?? null
}

function extractUpdated(source: string): string | null {
  const match = source.match(/^更新时间[:：]\s*(.+)$/m)
  return match?.[1]?.trim() ?? null
}

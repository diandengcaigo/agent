import Link from 'next/link'
import { desc } from 'drizzle-orm'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { db, schema } from '@/db/client'
import type { AgentSkillRow } from '@/db/schema'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { SkillRegistryOpsPanel } from '../v8-write-panels'

export const dynamic = 'force-dynamic'

export default async function V8SkillsPage() {
  const skills = await db.query.agentSkills.findMany({
    orderBy: [desc(schema.agentSkills.updatedAt)],
    limit: 24,
  })

  const summary = summarizeSkills(skills)
  const spotlight = skills.slice(0, 8)

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP8"
        title="Skill evolution"
        titleAccent="is live"
        summary="Skill templates, import/export, agent binding, usage tracking, and success rate updates already exist in the management surface. V8 now exposes them as a first-class capability."
        primaryHref="/management"
        primaryLabel="Open skill editor"
        secondaryHref="/management?section=skills"
        secondaryLabel="Open management hub"
        metrics={[
          { label: 'Skills', value: String(summary.total), hint: 'registered' },
          { label: 'Global', value: String(summary.global), hint: 'shared guides' },
          { label: 'Bound', value: String(summary.bound), hint: 'agent-specific' },
        ]}
        sideTitle="Skill operations"
        sideItems={[
          'Create or edit skills in management.',
          'Import and export bundles with versioned content.',
          'Track usage and success rate from live agent runs.',
        ]}
        sideStats={[
          { label: 'Registry', value: '/api/agent-skills', hint: 'CRUD + import/export' },
          { label: 'Operator', value: '/management', hint: 'editor surface' },
          { label: 'Mode', value: 'validated', hint: 'usage tracked' },
        ]}
      />

      <V8SectionPanel kicker="Workflow" title="What is now available" summary="Skill evolution is an operational registry with live create, update, import, and delete actions.">
        <div className="space-y-4">
          <SkillRegistryOpsPanel skills={skills} />
          <div className="grid gap-4 md:grid-cols-3">
            <ActionCard title="Edit skills" detail="Add, modify, or delete shared and agent-bound skills from the management console." href="/management" />
            <ActionCard title="Import / export" detail="Bundle skills into JSON, move them across environments, or restore them from exported files." href="/management" />
            <ActionCard title="Measure usage" detail="Use counts and success rates are persisted, so repeated updates can be observed." href="/management" />
          </div>
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Registry" title="Live skill set" summary="The current registry is the actual input to the agent prompt system.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {spotlight.map((skill) => (
            <Card key={skill.id} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{skill.name}</CardTitle>
                    <CardDescription className="text-slate-300">{skill.description}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {skill.agentId ?? 'global'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <PillRow label="Use count" value={String(skill.useCount)} />
                <PillRow label="Success" value={`${skill.successRate ?? 0}`} />
                <PillRow label="Keywords" value={skill.triggerKeywords.join(', ') || 'none'} />
                <PillRow label="Tags" value={skill.tags.join(', ') || 'none'} />
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function summarizeSkills(skills: AgentSkillRow[]) {
  return skills.reduce(
    (acc, skill) => ({
      total: acc.total + 1,
      global: acc.global + (skill.agentId ? 0 : 1),
      bound: acc.bound + (skill.agentId ? 1 : 0),
    }),
    { total: 0, global: 0, bound: 0 },
  )
}

function ActionCard({ title, detail, href }: { title: string; detail: string; href: string }) {
  return (
    <Link href={href} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8">
      <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{title}</div>
      <p className="mt-3 text-sm leading-6 text-slate-300">{detail}</p>
    </Link>
  )
}

function PillRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label}</div>
      <div className="mt-1 text-sm text-white">{value}</div>
    </div>
  )
}

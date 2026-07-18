'use client'

import { useEffect, useState } from 'react'
import { BookText, Loader2, Search, X } from 'lucide-react'
import type { AgentSkillRow } from '@/db/schema'

interface Props {
  selectedIds: string[]
  onChange: (ids: string[]) => void
}

export default function SkillSelector({ selectedIds, onChange }: Props) {
  const [skills, setSkills] = useState<AgentSkillRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetch('/api/agent-skills')
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then((data) => setSkills((data as { skills: AgentSkillRow[] }).skills ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const allTags = [...new Set(skills.flatMap((s) => s.tags ?? []))].sort()
  const filtered = skills.filter((s) => {
    if (!search) return true
    const q = search.toLowerCase()
    return s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      (s.triggerKeywords ?? []).some((kw) => kw.toLowerCase().includes(q))
  })

  const toggle = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((i) => i !== id))
    } else {
      onChange([...selectedIds, id])
    }
  }

  return (
    <section className="grid gap-3">
      <div className="flex items-center gap-2">
        <BookText className="size-4 text-muted-foreground" />
        <h3 className="text-sm font-medium">Agent Skills</h3>
        <span className="text-[11px] text-muted-foreground">{selectedIds.length} selected</span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search skills..."
          className="w-full rounded-md border bg-background py-1.5 pl-8 pr-3 text-xs outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex h-20 items-center justify-center"><Loader2 className="size-4 animate-spin text-muted-foreground" /></div>
      ) : skills.length === 0 ? (
        <div className="rounded-lg border px-3 py-6 text-center text-xs text-muted-foreground">No skills registered. Add skills in Management &rarr; Skills.</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border px-3 py-4 text-center text-xs text-muted-foreground">No skills match &quot;{search}&quot;</div>
      ) : (
        <div className="grid max-h-64 gap-1.5 overflow-y-auto rounded-lg border p-2">
          {filtered.map((skill) => {
            const selected = selectedIds.includes(skill.id)
            return (
              <button
                key={skill.id}
                type="button"
                onClick={() => toggle(skill.id)}
                className={`flex items-start gap-3 rounded-md border p-2.5 text-left transition ${
                  selected
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-transparent hover:bg-muted/50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => {}}
                  className="mt-0.5 size-3.5 rounded border-input accent-primary"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{skill.name}</span>
                    {skill.useCount > 0 && (
                      <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                        {skill.useCount}x
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{skill.description}</p>
                  {(skill.tags ?? []).length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {(skill.tags ?? []).map((tag) => (
                        <span key={tag} className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

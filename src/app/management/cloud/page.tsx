'use client'

import { Cloud, Loader2, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

interface Tenant {
  id: string
  name: string
  slug: string
  ownerId: string
  createdAt: number
}

interface Quota {
  tenantId: string
  resource: string
  limit: number
  used: number
}

export default function CloudPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [quotas, setQuotas] = useState<Record<string, Quota[]>>({})
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [selectedTenant, setSelectedTenant] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const tRes = await fetch('/api/cloud/tenants').then((r) => r.ok ? r.json() : null)
    const tenantsData: Tenant[] = (tRes as { tenants: Tenant[] } | null)?.tenants ?? []
    setTenants(tenantsData)

    const qMap: Record<string, Quota[]> = {}
    for (const t of tenantsData) {
      const qRes = await fetch(`/api/cloud/quota?tenantId=${encodeURIComponent(t.id)}`).then((r) => r.ok ? r.json() : null)
      qMap[t.id] = (qRes as { quotas: Quota[] } | null)?.quotas ?? []
    }
    setQuotas(qMap)
    setLoading(false)
  }, [])

  useEffect(() => { void fetchData() }, [fetchData])

  const handleCreate = async () => {
    if (!name.trim() || !ownerId.trim()) return
    setBusy('create')
    await fetch('/api/cloud/tenants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), ownerId: ownerId.trim() }),
    })
    setName('')
    setOwnerId('')
    setBusy(null)
    void fetchData()
  }

  return (
    <main className="h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6">
        <header className="flex items-center justify-between border-b pb-4">
          <div>
            <h1 className="text-2xl font-semibold">Cloud</h1>
            <p className="mt-1 text-sm text-muted-foreground">Multi-tenant quota and resource management.</p>
          </div>
          <Link href="/management" className="text-sm text-muted-foreground underline-offset-2 hover:underline">&larr; Back to Management</Link>
        </header>

        {loading ? (
          <div className="flex h-40 items-center justify-center"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <>
            {/* Create tenant */}
            <section className="rounded-xl border bg-card p-4 shadow-sm">
              <h2 className="mb-3 text-sm font-semibold">Create Tenant</h2>
              <div className="flex items-end gap-3">
                <div className="grid gap-1">
                  <label className="text-xs font-medium">Name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm outline-none" placeholder="tenant-name" />
                </div>
                <div className="grid gap-1">
                  <label className="text-xs font-medium">Owner ID</label>
                  <input value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm outline-none" placeholder="user-id" />
                </div>
                <button type="button" onClick={() => void handleCreate()} disabled={busy === 'create' || !name.trim() || !ownerId.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50">
                  {busy === 'create' ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Create
                </button>
              </div>
            </section>

            {/* Tenants */}
            {tenants.length === 0 ? (
              <div className="flex h-24 items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground">No tenants registered.</div>
            ) : (
              <section className="grid gap-3">
                {tenants.map((t) => (
                  <div key={t.id} className="rounded-xl border bg-card p-4 shadow-sm">
                    <button type="button" onClick={() => setSelectedTenant(selectedTenant === t.id ? null : t.id)} className="flex w-full items-center justify-between text-left">
                      <div>
                        <span className="text-sm font-medium">{t.name}</span>
                        <span className="ml-2 text-xs text-muted-foreground">slug: {t.slug}</span>
                        <span className="ml-2 text-xs text-muted-foreground">owner: {t.ownerId}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{quotas[t.id]?.length ?? 0} quotas</span>
                    </button>

                    {selectedTenant === t.id && (
                      <div className="mt-3 grid gap-1.5 border-t pt-3">
                        {!quotas[t.id] || quotas[t.id].length === 0 ? (
                          <div className="text-xs text-muted-foreground">No quotas set.</div>
                        ) : (
                          quotas[t.id].map((q) => (
                            <div key={q.resource} className="flex items-center gap-3 rounded-md border px-3 py-2 text-xs">
                              <code className="text-muted-foreground">{q.resource}</code>
                              <div className="flex-1">
                                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                  <div className={`h-full rounded-full ${q.used / q.limit > 0.8 ? 'bg-red-500' : q.used / q.limit > 0.6 ? 'bg-amber-500' : 'bg-green-500'}`}
                                    style={{ width: `${Math.min((q.used / Math.max(q.limit, 1)) * 100, 100)}%` }} />
                                </div>
                              </div>
                              <span className="tabular-nums text-muted-foreground">{q.used}/{q.limit === -1 ? '∞' : q.limit}</span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </section>
            )}

            <button type="button" onClick={() => void fetchData()} className="self-start rounded-md border px-3 py-1.5 text-xs transition hover:bg-accent">Refresh</button>
          </>
        )}
      </div>
    </main>
  )
}

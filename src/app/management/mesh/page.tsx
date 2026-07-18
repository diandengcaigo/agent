'use client'

import { CheckCircle2, Loader2, Monitor, XCircle } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

// ─── Types ────────────────────────────────────────────────────

type NodeStatus = 'online' | 'offline' | 'degraded' | 'unreachable'

interface PeerNode {
  nodeId: string
  host: string
  port: number
  capabilities: string[]
  status: NodeStatus
  lastSeen: number
}

interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy'
  nodeId: string
  peers: number
  uptime: number
  timestamp: number
}

interface PeersResponse {
  peers: PeerNode[]
}

const STATUS_ICON: Record<NodeStatus, { icon: typeof CheckCircle2; color: string; label: string }> = {
  online: { icon: CheckCircle2, color: 'text-green-500', label: 'Online' },
  offline: { icon: XCircle, color: 'text-gray-400', label: 'Offline' },
  degraded: { icon: Loader2, color: 'text-amber-500', label: 'Degraded' },
  unreachable: { icon: XCircle, color: 'text-red-500', label: 'Unreachable' },
}

// ─── Helper ───────────────────────────────────────────────────

function formatUptime(ms: number): string {
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${s % 60}s`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}

// ─── Component ────────────────────────────────────────────────

export default function MeshPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [peers, setPeers] = useState<PeerNode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [healthRes, peersRes] = await Promise.all([
        fetch('/api/mesh/health'),
        fetch('/api/mesh/peers'),
      ])
      if (healthRes.ok) {
        setHealth(await healthRes.json() as HealthResponse)
      } else {
        setHealth(null)
      }
      if (peersRes.ok) {
        const data = await peersRes.json() as PeersResponse
        setPeers(data.peers)
      } else {
        setPeers([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch mesh data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void fetchData() }, [fetchData])

  const onlinePeers = peers.filter((p) => p.status === 'online')
  const healthColor = health?.status === 'healthy' ? 'text-green-500' : health?.status === 'degraded' ? 'text-amber-500' : 'text-red-500'

  return (
    <main className="h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6">
        <header className="flex items-center justify-between border-b pb-4">
          <div>
            <h1 className="text-2xl font-semibold">Agent Mesh Network</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Peer-to-peer agent mesh — topology, health, and peer discovery.
            </p>
          </div>
          <Link href="/management" className="text-sm text-muted-foreground underline-offset-2 hover:underline">
            &larr; Back to Management
          </Link>
        </header>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : !health && peers.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground">
            Mesh is not enabled. Set <code className="mx-1 rounded bg-muted px-1.5 py-0.5 text-xs">MESH_ENABLED=true</code> to activate.
          </div>
        ) : (
          <>
            {/* Health card */}
            {health && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <div className="flex items-center gap-4">
                  <Monitor className={`size-10 ${healthColor}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-semibold capitalize">{health.status}</span>
                      <span className={`size-2 rounded-full ${health.status === 'healthy' ? 'bg-green-500' : health.status === 'degraded' ? 'bg-amber-500' : 'bg-red-500'}`} />
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Node <code className="rounded bg-muted px-1 font-mono">{health.nodeId}</code>
                      &nbsp;· {health.peers} peers &nbsp;· Uptime {formatUptime(health.uptime)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchData()}
                    className="rounded-md border px-3 py-1.5 text-xs transition hover:bg-accent"
                  >
                    Refresh
                  </button>
                </div>
              </section>
            )}

            {/* Peer table */}
            <section>
              <h2 className="mb-3 text-sm font-medium text-muted-foreground">
                Peers ({onlinePeers.length}/{peers.length} online)
              </h2>
              {peers.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground">
                  No peers discovered.
                </div>
              ) : (
                <div className="grid gap-2">
                  {peers.map((peer) => {
                    const st = STATUS_ICON[peer.status]
                    const Icon = st.icon
                    return (
                      <div key={peer.nodeId} className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
                        <Icon className={`size-5 shrink-0 ${st.color}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{peer.nodeId}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              peer.status === 'online' ? 'bg-green-100 text-green-800' :
                              peer.status === 'degraded' ? 'bg-amber-100 text-amber-800' :
                              'bg-gray-100 text-gray-500'
                            }`}>
                              {st.label}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {peer.host}:{peer.port}
                            {peer.capabilities.length > 0 && ` · ${peer.capabilities.join(', ')}`}
                            &nbsp;· Last seen {new Date(peer.lastSeen).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}

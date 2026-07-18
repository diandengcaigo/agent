// ── Node Configuration ──────────────────────────────────────────────

export interface MeshNodeConfig {
  id: string
  host: string
  port: number
  label?: string
  publicKey?: string
}

// ── Discovery Provider ──────────────────────────────────────────────

export interface MeshDiscoveryProvider {
  /** Advertise this node on the network. */
  advertise(config: MeshNodeConfig): void | Promise<void>
  /** Un-advertise / leave the network. */
  withdraw(): void | Promise<void>
  /** Subscribe to peer arrivals and departures. */
  onPeerEvent(
    handler: (event: MeshPeerEvent) => void,
  ): () => void
}

export type MeshPeerEvent =
  | { kind: 'discovered'; node: MeshNodeInfo }
  | { kind: 'lost'; nodeId: string }

// ── Node Runtime Info ───────────────────────────────────────────────

export type MeshNodeStatus = 'online' | 'offline' | 'degraded' | 'unreachable'

export interface MeshNodeInfo {
  nodeId: string
  host: string
  port: number
  capabilities: string[]
  status: MeshNodeStatus
  lastSeen: number // unix epoch ms
}

// ── Protocol Messages ───────────────────────────────────────────────

export type MeshMessageType =
  | 'DISCOVERY'
  | 'INVOKE'
  | 'EVIDENCE'
  | 'ACK'
  | 'ERROR'

export interface MeshMessageDiscovery {
  type: 'DISCOVERY'
  nodeId: string
  capabilities: string[]
}

export interface MeshMessageInvoke {
  type: 'INVOKE'
  targetId: string
  requestId: string
  tool: string
  args: Record<string, unknown>
}

export interface MeshMessageEvidence {
  type: 'EVIDENCE'
  requestId: string
  payload: unknown
}

export interface MeshMessageAck {
  type: 'ACK'
  requestId: string
  status: 'accepted' | 'rejected'
  reason?: string
}

export interface MeshMessageError {
  type: 'ERROR'
  requestId: string
  code: string
  message: string
}

export type MeshMessage =
  | MeshMessageDiscovery
  | MeshMessageInvoke
  | MeshMessageEvidence
  | MeshMessageAck
  | MeshMessageError

// ── Wire Format ─────────────────────────────────────────────────────

export interface MeshWireEnvelope {
  version: number
  messageType: MeshMessageType
  payload: MeshMessage
  signature?: string
  senderId: string
  timestamp: number // unix epoch ms
}

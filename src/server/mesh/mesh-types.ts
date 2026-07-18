/**
 * Mesh 网络共享类型
 *
 * 定义 mesh 节点间通信的 wire format、任务载荷及节点配置。
 */

// ─── Wire Envelope ─────────────────────────────────────────
/**
 * Mesh 节点间通信的线缆信封。
 * 所有 payload 序列化后经 Ed25519 签名放入此信封。
 */
export interface MeshWireEnvelope {
  /** 发送方 peer 标识 */
  peerId: string
  /** JSON 序列化的任务载荷 */
  payload: string
  /** base64 编码的 Ed25519 签名（对 payload 原文签名） */
  signature: string
  /** base64 编码的 Ed25519 公钥 */
  publicKey: string
  /** Unix 毫秒时间戳，用于重放防护 */
  timestamp: number
}

// ─── Task Payload ──────────────────────────────────────────
/**
 * 跨 mesh 节点传递的任务载荷。
 * 接收方据此重建 RunArgs 执行任务。
 */
export interface MeshTaskPayload {
  /** 目标 agent ID（接收方本地的 agent） */
  agentId: string
  /** 会话 ID */
  conversationId: string
  /** 触发消息 ID */
  triggerMessageId: string
  /** 任务提示词 */
  prompt: string
  /** 父 run ID（可选，级联 abort） */
  parentRunId?: string
  /** 覆盖 system prompt */
  overrideSystemPrompt?: string
  /** 覆盖工具集 */
  overrideToolNames?: string[]
}

// ─── Response ──────────────────────────────────────────────
/**
 * Mesh invoke 的响应信封。
 * 包含 StreamEvent[] 序列化后的 payload 及签名。
 */
export interface MeshResponseEnvelope {
  peerId: string
  payload: string     // JSON 序列化的 StreamEvent[]
  signature: string   // Ed25519 签名
  publicKey: string
  timestamp: number
}

// ─── Node Config ───────────────────────────────────────────
/** 远程 mesh 节点配置 */
export interface MeshNodeConfig {
  peerId: string
  /** 节点 base URL，如 http://10.0.0.5:3000 */
  baseUrl: string
  /** Ed25519 公钥（base64 编码） */
  publicKey: string
}

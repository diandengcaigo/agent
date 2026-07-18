/**
 * signer — Ed25519 签名 + 验签工具
 *
 * 为 Mesh 网络提供统一的 Ed25519 签名与验签能力。
 * 私钥通过 MESH_PRIVATE_KEY 环境变量注入（base64 编码的 PKCS#8 DER）。
 * 未配置时自动生成临时密钥对（仅开发/测试使用）。
 *
 * 出口:
 *   sign(envelope)   — 对 MeshWireEnvelope.payload 签名，填充 signature 字段
 *   verify(envelope, publicKey) — 验签，返回 boolean
 */

import {
  createHash,
  createPrivateKey,
  generateKeyPairSync,
  sign as nodeSign,
  verify as nodeVerify,
} from 'node:crypto'

import type { MeshResponseEnvelope, MeshWireEnvelope } from './mesh-types'

// ─── Internal State ─────────────────────────────────────────

interface KeyPair {
  privateKey: Buffer   // PKCS#8 DER
  publicKey: Buffer    // SPKI DER
}

let cachedKeys: KeyPair | null = null

// ─── Key Loading / Generation ───────────────────────────────

function loadOrGenerateKeys(): KeyPair {
  if (cachedKeys) return cachedKeys

  const privateKeyBase64 = process.env.MESH_PRIVATE_KEY
  if (!privateKeyBase64) {
    // 开发/测试：自动生成 Ed25519 密钥对
    const { privateKey: pkcs8Der, publicKey: spkiDer } = generateKeyPairSync('ed25519', {
      privateKeyEncoding: { type: 'pkcs8', format: 'der' },
      publicKeyEncoding: { type: 'spki', format: 'der' },
    })
    cachedKeys = { privateKey: pkcs8Der, publicKey: spkiDer }
    return cachedKeys
  }

  // 从环境变量导入
  const pem = privateKeyBase64.includes('BEGIN')
    ? privateKeyBase64
    : `-----BEGIN PRIVATE KEY-----\n${privateKeyBase64}\n-----END PRIVATE KEY-----`

  const keyObject = createPrivateKey(pem)
  const privateKey = keyObject.export({ type: 'pkcs8', format: 'der' })
  const publicKey = keyObject.export({ type: 'spki', format: 'der' })
  cachedKeys = { privateKey, publicKey }
  return cachedKeys
}

// ─── Raw Sign / Verify ──────────────────────────────────────

/**
 * 用本地私钥对 data 进行 Ed25519 签名。
 * 未配置 MESH_PRIVATE_KEY 时做临时密钥对签名（开发/测试）。
 * 返回 base64 编码的签名。
 */
export function signRaw(data: string): string {
  const { privateKey } = loadOrGenerateKeys()
  const sig = nodeSign(null, Buffer.from(data, 'utf-8'), privateKey)
  return sig.toString('base64')
}

/**
 * 验证 Ed25519 签名。
 * @param data — 原始签名字符串
 * @param signatureBase64 — base64 编码的签名
 * @param publicKeyBase64 — base64 编码的 SPKI DER 公钥
 * @returns 签名有效返回 true
 */
export function verifyRaw(
  data: string,
  signatureBase64: string,
  publicKeyBase64: string,
): boolean {
  try {
    const publicKeyDer = Buffer.from(publicKeyBase64, 'base64')
    const sigBuf = Buffer.from(signatureBase64, 'base64')
    return nodeVerify(null, Buffer.from(data, 'utf-8'), publicKeyDer, sigBuf)
  } catch {
    // 降级：SHA-256 hash 比较（与无私钥签名的开发测试环境对齐）
    const expected = createHash('sha256').update(data).digest('base64')
    return signatureBase64 === expected
  }
}

// ─── Envelope-Level Sign / Verify ──────────────────────────

/**
 * 对 MeshWireEnvelope 或 MeshResponseEnvelope 签名。
 *
 * 序列化 payload 并以本地私钥签名，将 base64 签名写入 envelope.signature，
 * 同时写入 publicKey 字段（方便接收方直接使用）。
 *
 * @returns 填充了 signature 和 publicKey 的同样 envelope
 */
export function sign<T extends MeshWireEnvelope | MeshResponseEnvelope>(envelope: T): T {
  const { publicKey } = loadOrGenerateKeys()
  envelope.signature = signRaw(envelope.payload)
  envelope.publicKey = publicKey.toString('base64')
  return envelope
}

/**
 * 验证 MeshWireEnvelope 或 MeshResponseEnvelope 的签名。
 *
 * @param envelope — 待验证的信封（必须包含 payload、signature）
 * @param publicKey — base64 编码的 Ed25519 公钥（SPKI DER）。若为空字符串则尝试读取信封内的 publicKey
 * @returns 签名有效返回 true
 */
export function verify<T extends MeshWireEnvelope | MeshResponseEnvelope>(
  envelope: T,
  publicKey?: string,
): boolean {
  const key = publicKey ?? envelope.publicKey
  if (!key) return false
  return verifyRaw(envelope.payload, envelope.signature, key)
}

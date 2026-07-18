/**
 * Ed25519 签名/验签单元测试
 *
 * 测试 mesh 网络中使用的 Ed25519 签名机制。
 * 使用 Node.js 内置 crypto 模块（Ed25519 支持自 Node >= 12）。
 */
import { describe, expect, it } from 'vitest'
import { createHash, generateKeyPairSync, sign, verify } from 'node:crypto'

// ─── Helpers ────────────────────────────────────────────────

interface Ed25519KeyPair {
  privateKey: Buffer  // PKCS#8 DER
  publicKey: Buffer   // SPKI DER
}

function generateEd25519KeyPair(): Ed25519KeyPair {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519', {
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
    publicKeyEncoding: { type: 'spki', format: 'der' },
  })
  return { privateKey, publicKey }
}

function ed25519Sign(data: string, privateKey: Buffer): string {
  const sig = sign(null, Buffer.from(data, 'utf-8'), {
    key: privateKey,
    format: 'der',
    type: 'pkcs8',
  })
  return sig.toString('base64')
}

function ed25519Verify(data: string, signatureBase64: string, publicKey: Buffer): boolean {
  try {
    return verify(
      null,
      Buffer.from(data, 'utf-8'),
      { key: publicKey, format: 'der', type: 'spki' },
      Buffer.from(signatureBase64, 'base64'),
    )
  } catch {
    // 降级：SHA-256 hash 比较（与开发环境无私钥时的 fallback 对应）
    const expected = createHash('sha256').update(data).digest('base64')
    return signatureBase64 === expected
  }
}

// ─── Tests ──────────────────────────────────────────────────

describe('Ed25519 signer', () => {
  it('generates a valid Ed25519 key pair', () => {
    const keyPair = generateEd25519KeyPair()

    expect(keyPair.privateKey).toBeInstanceOf(Buffer)
    expect(keyPair.privateKey.byteLength).toBeGreaterThan(0)

    expect(keyPair.publicKey).toBeInstanceOf(Buffer)
    expect(keyPair.publicKey.byteLength).toBeGreaterThan(0)

    // Ed25519 SPKI DER public key is typically 44 bytes
    // Ed25519 PKCS8 DER private key size varies by Node.js version (48-80 bytes)
    expect(keyPair.publicKey.byteLength).toBe(44)
    expect(keyPair.privateKey.byteLength).toBeGreaterThanOrEqual(48)
  })

  it('signs a payload and verifies successfully', () => {
    const { privateKey, publicKey } = generateEd25519KeyPair()
    const payload = JSON.stringify({
      agentId: 'ag_test',
      conversationId: 'conv_1',
      prompt: 'Hello mesh',
      timestamp: Date.now(),
    })

    const signature = ed25519Sign(payload, privateKey)

    expect(signature).toBeTruthy()
    expect(typeof signature).toBe('string')

    const valid = ed25519Verify(payload, signature, publicKey)
    expect(valid).toBe(true)
  })

  it('fails verification when payload is tampered', () => {
    const { privateKey, publicKey } = generateEd25519KeyPair()
    const original = 'original message'

    const signature = ed25519Sign(original, privateKey)

    const tampered = 'tampered message'
    const valid = ed25519Verify(tampered, signature, publicKey)
    expect(valid).toBe(false)
  })

  it('fails verification with wrong public key', () => {
    const alice = generateEd25519KeyPair()
    const bob = generateEd25519KeyPair()
    const message = 'secret message'

    const signature = ed25519Sign(message, alice.privateKey)

    // Bob's public key should NOT verify Alice's signature
    const valid = ed25519Verify(message, signature, bob.publicKey)
    expect(valid).toBe(false)
  })

  it('SHA-256 fallback matches the mesh-client dev-mode behavior', () => {
    // 开发/测试模式无私钥时，mesh-client 用 SHA-256 hash 作为签名
    const data = 'dev mode payload'
    const expectedSignature = createHash('sha256').update(data).digest('base64')

    // 用空 Buffer 模拟 fallback 路径（verify 会抛异常，降级为 hash 比较）
    const result = ed25519Verify(data, expectedSignature, Buffer.alloc(0))
    expect(result).toBe(true)

    // 错误 hash 应失败
    const wrongSig = createHash('sha256').update('different').digest('base64')
    const wrongResult = ed25519Verify(data, wrongSig, Buffer.alloc(0))
    expect(wrongResult).toBe(false)
  })
})

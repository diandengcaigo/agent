import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'

import { decrypt, encrypt, getSecretStoreKey, maskApiKey } from './secret-store'

// ─── Helpers ─────────────────────────────────────────────────

/** 生成 32 字节随机 hex 密钥（仅供测试使用） */
function randomKeyHex(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * 在测试中使用固定密钥。
 * 返回一个函数，恢复原始环境变量。
 */
function useFixedKey(hexKey: string): () => void {
  const prev = process.env.SECRET_STORE_KEY
  process.env.SECRET_STORE_KEY = hexKey
  return () => {
    if (prev === undefined) {
      delete process.env.SECRET_STORE_KEY
    } else {
      process.env.SECRET_STORE_KEY = prev
    }
  }
}

// ─── Tests ────────────────────────────────────────────────────

describe('encrypt / decrypt', () => {
  let restore: () => void
  const fixedKey = randomKeyHex()

  beforeEach(() => {
    restore = useFixedKey(fixedKey)
  })

  afterEach(() => {
    restore()
  })

  it('应正确加解密普通文本', () => {
    const plaintext = 'hello-world'
    const encrypted = encrypt(plaintext)
    expect(encrypted).toBeTypeOf('string')
    expect(encrypted).not.toBe(plaintext)

    const decrypted = decrypt(encrypted)
    expect(decrypted).toBe(plaintext)
  })

  it('应正确加解密包含特殊字符的文本', () => {
    const plaintext = 'sk-ant-abc123!@#$%^&*()_+{}[]|\\:;"<>,.?/~`'
    const encrypted = encrypt(plaintext)
    const decrypted = decrypt(encrypted)
    expect(decrypted).toBe(plaintext)
  })

  it('应正确加解密中文文本', () => {
    const plaintext = '你好世界！API Key 加密测试。'
    const encrypted = encrypt(plaintext)
    const decrypted = decrypt(encrypted)
    expect(decrypted).toBe(plaintext)
  })

  it('应正确加解密空字符串', () => {
    const plaintext = ''
    const encrypted = encrypt(plaintext)
    const decrypted = decrypt(encrypted)
    expect(decrypted).toBe(plaintext)
  })

  it('每次加密应产生不同的密文（IV 随机性）', () => {
    const plaintext = 'same-text'
    const r1 = encrypt(plaintext)
    const r2 = encrypt(plaintext)
    expect(r1).not.toBe(r2)
  })

  it('密文格式应为 iv:tag:ciphertext（各 3 段）', () => {
    const encrypted = encrypt('format-test')
    const parts = encrypted.split(':')
    expect(parts).toHaveLength(3)
    // 每段都应为有效 base64
    for (const part of parts) {
      expect(() => Buffer.from(part, 'base64').toString('utf-8')).not.toThrow()
    }
  })
})

describe('decrypt 错误处理', () => {
  let restore: () => void
  const keyA = randomKeyHex()
  const keyB = randomKeyHex()

  beforeEach(() => {
    // 默认用 keyA
    restore = useFixedKey(keyA)
  })

  afterEach(() => {
    restore()
  })

  it('不同密钥解密应失败', () => {
    const encrypted = encrypt('secret-data')

    // 切换到 keyB
    restore()
    restore = useFixedKey(keyB)

    expect(() => decrypt(encrypted)).toThrow()
  })

  it('篡改 IV 应失败', () => {
    const encrypted = encrypt('tamper-test')
    const parts = encrypted.split(':')
    // 篡改 IV
    const tamperedIv = Buffer.from('fakeivfakeivfakeivfakeiv==').toString('base64')
    parts[0] = tamperedIv
    const tampered = parts.join(':')

    expect(() => decrypt(tampered)).toThrow()
  })

  it('篡改 authTag 应失败', () => {
    const encrypted = encrypt('tamper-tag-test')
    const parts = encrypted.split(':')
    // 篡改 tag
    parts[1] = Buffer.from('faketag1234567890').toString('base64')
    const tampered = parts.join(':')

    expect(() => decrypt(tampered)).toThrow()
  })

  it('篡改密文数据应失败', () => {
    const encrypted = encrypt('tamper-data-test')
    const parts = encrypted.split(':')
    // 篡改 ciphertext
    const origData = Buffer.from(parts[2], 'base64')
    origData[0] ^= 0xff // 翻转第一个字节
    parts[2] = origData.toString('base64')
    const tampered = parts.join(':')

    expect(() => decrypt(tampered)).toThrow()
  })

  it('无效格式（少于 3 段）应抛出错误', () => {
    expect(() => decrypt('invalid-format')).toThrow()
    expect(() => decrypt('too:many:parts:here')).toThrow()
  })

  it('空字符串应抛出错误', () => {
    expect(() => decrypt('')).toThrow()
  })
})

describe('getSecretStoreKey', () => {
  const savedEnv = process.env.SECRET_STORE_KEY

  afterEach(() => {
    if (savedEnv === undefined) {
      delete process.env.SECRET_STORE_KEY
    } else {
      process.env.SECRET_STORE_KEY = savedEnv
    }
  })

  it('应优先使用环境变量中的密钥', () => {
    const hexKey = randomKeyHex()
    process.env.SECRET_STORE_KEY = hexKey
    const key = getSecretStoreKey()
    expect(key.toString('hex')).toBe(hexKey)
  })

  it('环境变量密钥长度错误时应回退（不会报错）', () => {
    process.env.SECRET_STORE_KEY = 'not-a-valid-hex-length'
    // 不会抛出异常，会回退到生成新密钥或文件密钥
    expect(() => getSecretStoreKey()).not.toThrow()
  })
})

describe('maskApiKey', () => {
  it('正常长度的 key 应显示前 4 后 4', () => {
    const key = 'sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    const masked = maskApiKey(key)
    expect(masked).toBe('sk-a****6789')
    expect(masked.length).toBeLessThan(key.length)
  })

  it('刚好 8 字符的 key 应显示前 2 后 2', () => {
    const key = '12345678'
    const masked = maskApiKey(key)
    expect(masked).toBe('12****78')
  })

  it('不足 8 字符的 key 应显示前 2 后 2', () => {
    const key = 'abc123'
    const masked = maskApiKey(key)
    expect(masked).toBe('ab****23')
  })

  it('空字符串应返回空', () => {
    expect(maskApiKey('')).toBe('')
  })

  it('不包含 sk- 前缀的 key 也应正确处理', () => {
    const key = 'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
    const masked = maskApiKey(key)
    expect(masked).toMatch(/^.{4}\*{4}.{4}$/)
  })
})

/**
 * SecretStore — AES-256-GCM 加密模块
 *
 * 提供 API Key 等敏感数据的加密/解密功能。
 * 加密密钥来自环境变量 SECRET_STORE_KEY（32 字节 hex），
 * 或自动生成并持久化到本地的密钥文件（~/.bitdance-agenthub/secret-store.key）。
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 16      // GCM 推荐 96 bits = 12 bytes，但 16 也行
const AUTH_TAG_LENGTH = 16 // 128 bits
const KEY_LENGTH = 32      // 256 bits

/** 密钥文件存储路径 */
function getKeyFilePath(): string {
  const dir = join(homedir(), '.bitdance-agenthub')
  return join(dir, 'secret-store.key')
}

/**
 * 获取加密密钥。
 *
 * 优先级：
 * 1. 环境变量 `SECRET_STORE_KEY`（32 字节 hex 字符串）
 * 2. 本地密钥文件 `~/.bitdance-agenthub/secret-store.key`
 * 3. 自动生成并持久化到本地密钥文件
 */
export function getSecretStoreKey(): Buffer {
  // 1. 环境变量
  const envKey = process.env.SECRET_STORE_KEY
  if (envKey) {
    const buf = Buffer.from(envKey, 'hex')
    if (buf.length === KEY_LENGTH) {
      return buf
    }
    console.error(
      `[SecretStore] SECRET_STORE_KEY 长度无效（期望 ${KEY_LENGTH * 2} hex 字符，实际 ${envKey.length}），将回退到密钥文件`,
    )
  }

  // 2. 密钥文件
  const keyPath = getKeyFilePath()
  if (existsSync(keyPath)) {
    const raw = readFileSync(keyPath, 'utf-8').trim()
    const buf = Buffer.from(raw, 'hex')
    if (buf.length === KEY_LENGTH) {
      return buf
    }
    console.error(
      `[SecretStore] 密钥文件内容无效（期望 ${KEY_LENGTH * 2} hex 字符），将重新生成`,
    )
  }

  // 3. 自动生成并持久化
  const newKey = randomBytes(KEY_LENGTH)
  const dir = join(homedir(), '.bitdance-agenthub')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  writeFileSync(keyPath, newKey.toString('hex'), 'utf-8')
  console.log(`[SecretStore] 已生成新密钥文件: ${keyPath}`)
  return newKey
}

/**
 * 加密明文。
 *
 * @param plaintext - 待加密的明文字符串
 * @returns base64 编码密文，格式: `iv:tag:ciphertext`
 */
export function encrypt(plaintext: string): string {
  const key = getSecretStoreKey()
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH })

  // cipher.update 返回 Buffer，拼接后 getAuthTag
  const part1: Buffer = cipher.update(plaintext, 'utf-8') as Buffer
  const part2: Buffer = cipher.final() as Buffer
  const encrypted = Buffer.concat([part1, part2])
  const authTag = cipher.getAuthTag()

  // 格式: base64(iv):base64(tag):base64(ciphertext)
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`
}

/**
 * 解密密文。
 *
 * @param encrypted - encrypt() 返回的 base64 格式密文
 * @returns 解密后的明文字符串
 * @throws 密钥错误或密文被篡改时抛出异常
 */
export function decrypt(encrypted: string): string {
  const key = getSecretStoreKey()
  const parts = encrypted.split(':')
  if (parts.length !== 3) {
    throw new Error('[SecretStore] 密文格式无效 — 需要 iv:tag:ciphertext')
  }

  const [ivB64, tagB64, dataB64] = parts
  const iv = Buffer.from(ivB64, 'base64')
  const authTag = Buffer.from(tagB64, 'base64')
  const data = Buffer.from(dataB64, 'base64')

  if (iv.length !== IV_LENGTH) {
    throw new Error(`[SecretStore] IV 长度无效（期望 ${IV_LENGTH}，实际 ${iv.length}）`)
  }
  if (authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error(`[SecretStore] AuthTag 长度无效（期望 ${AUTH_TAG_LENGTH}，实际 ${authTag.length}）`)
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH })
  decipher.setAuthTag(authTag)

  const part1: string = decipher.update(data) as unknown as string
  const part2: string = decipher.final() as unknown as string
  return part1 + part2
}

/**
 * 脱敏显示 API Key。
 *
 * 只显示前 4 个和后 4 个字符，中间用 `****` 替代。
 * 如果 key 长度不足 8 字符，则只显示前 2 + 后 2。
 *
 * @param key - 原始的 API Key
 * @returns 脱敏后的字符串
 */
export function maskApiKey(key: string): string {
  if (!key) {
    return ''
  }
  if (key.length <= 8) {
    const prefix = key.slice(0, 2)
    const suffix = key.slice(-2)
    return `${prefix}****${suffix}`
  }
  const prefix = key.slice(0, 4)
  const suffix = key.slice(-4)
  return `${prefix}****${suffix}`
}

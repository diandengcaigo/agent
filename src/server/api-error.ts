import { isAppError } from '@/server/app-error'

export function statusForErrorMessage(input: unknown): number {
  if (isAppError(input)) return input.status

  const message = typeof input === 'string' ? input : input instanceof Error ? input.message : String(input)
  const normalized = message.toLowerCase()

  if (
    normalized.includes('not found') ||
    normalized.includes('不存在') ||
    normalized.includes('missing after') ||
    normalized.includes('missing afterwards')
  ) {
    return 404
  }

  if (
    normalized.includes('already exists') ||
    normalized.includes('已存在') ||
    normalized.includes('duplicate') ||
    normalized.includes('conflict') ||
    normalized.includes('cannot be deleted') ||
    normalized.includes('cannot be exported')
  ) {
    return 409
  }

  if (
    normalized.includes('invalid') ||
    normalized.includes('required') ||
    normalized.includes('must be') ||
    normalized.includes('cannot') ||
    normalized.includes('empty') ||
    normalized.includes('too large') ||
    normalized.includes('path traversal') ||
    normalized.includes('acknowledgement') ||
    normalized.includes('risk')
  ) {
    return 400
  }

  return 500
}

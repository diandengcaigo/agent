import type { MessagePart } from '@/shared/types'

export function xmlAttr(s: string): string {
  return `"${escapeXml(s).replace(/"/g, '&quot;')}"`
}

export function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function extractTextFromParts(parts: MessagePart[]): string {
  return parts
    .map((p) => {
      if (p.type === 'text' || p.type === 'thinking') return p.content
      if (p.type === 'code') return '```' + p.language + '\n' + p.content + '\n```'
      if (p.type === 'image_attachment') {
        return `[图片附件: ${p.fileName} (${formatSize(p.size)}, ${p.mimeType}) · id=${p.attachmentId}]`
      }
      if (p.type === 'file_attachment') {
        return `[文件附件: ${p.fileName} (${formatSize(p.size)}, ${p.mimeType}) · id=${p.attachmentId}]`
      }
      return ''
    })
    .filter(Boolean)
    .join('\n\n')
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

export function ensureIncludes(arr: string[], v: string): string[] {
  return arr.includes(v) ? arr : [...arr, v]
}

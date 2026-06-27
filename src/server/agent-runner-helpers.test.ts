import { describe, expect, it } from 'vitest'

import { ensureIncludes, escapeXml, extractTextFromParts, formatSize, xmlAttr } from './agent-runner-helpers'

describe('agent-runner helpers', () => {
  it('escapes xml attributes and text content safely', () => {
    expect(escapeXml('a & b < c > d')).toBe('a &amp; b &lt; c &gt; d')
    expect(xmlAttr('a "quoted" & value')).toBe('"a &quot;quoted&quot; &amp; value"')
  })

  it('extracts mixed message parts into readable text', () => {
    expect(
      extractTextFromParts([
        { type: 'text', content: 'hello' },
        { type: 'thinking', content: 'plan' },
        { type: 'code', language: 'ts', content: 'const x = 1' },
        {
          type: 'image_attachment',
          attachmentId: 'att_1',
          fileName: 'diagram.png',
          mimeType: 'image/png',
          size: 1536,
        },
        {
          type: 'file_attachment',
          attachmentId: 'att_2',
          fileName: 'notes.md',
          mimeType: 'text/markdown',
          size: 2 * 1024 * 1024,
        },
      ]),
    ).toBe(
      [
        'hello',
        'plan',
        '```ts\nconst x = 1\n```',
        '[图片附件: diagram.png (1.5KB, image/png) · id=att_1]',
        '[文件附件: notes.md (2.0MB, text/markdown) · id=att_2]',
      ].join('\n\n'),
    )
  })

  it('keeps arrays stable when values already exist', () => {
    const existing = ['a', 'b']
    expect(ensureIncludes(existing, 'b')).toBe(existing)
    expect(ensureIncludes(existing, 'c')).toEqual(['a', 'b', 'c'])
  })

  it('formats sizes using kb and mb thresholds', () => {
    expect(formatSize(512)).toBe('512B')
    expect(formatSize(2048)).toBe('2.0KB')
    expect(formatSize(3 * 1024 * 1024)).toBe('3.0MB')
  })
})

#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import path from 'node:path'

const evidencePath = path.resolve('docs/v9/v9-wp7-hardening-gate-evidence.md')
const content = readFileSync(evidencePath, 'utf8')

const requiredFragments = [
  '# AgentHub V9 WP7 Hardening Gate Evidence',
  '## Gate surface',
  '## Validation',
  '## Evidence boundaries',
  '## Outcome',
  'RC tag creation is forbidden in this slice.',
  'GA sign-off is forbidden in this slice.',
]

const missing = requiredFragments.filter((fragment) => !content.includes(fragment))

if (missing.length > 0) {
  console.error(`Missing evidence checklist fragments: ${missing.join(', ')}`)
  process.exit(1)
}

console.log('WP7 hardening evidence checklist PASS')

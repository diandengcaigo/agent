import { access, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const vaultRoot = path.join(repoRoot, 'docs', 'obsidian')
const timestamp = new Date().toISOString()
const today = timestamp.slice(0, 10)

const args = parseArgs(process.argv.slice(2))
const summaryType = args.type ?? 'weekly'
const title = args.title ?? defaultTitle(summaryType, today)
const fileName = `${today}-${summaryType}-summary.md`
const notePath = path.join(vaultRoot, 'Notes', fileName)

await mkdir(path.dirname(notePath), { recursive: true })

if (!args.force) {
  try {
    await access(notePath)
    console.log(`Summary note already exists: ${notePath}`)
    process.exit(0)
  } catch {
    // create a fresh note
  }
}

await writeFile(notePath, buildSummaryNote({
  title,
  currentTimestamp: timestamp,
  currentDate: today,
  summaryType,
}), 'utf8')

console.log(`Summary note written to ${notePath}`)

function parseArgs(argv) {
  const result = {}

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--force') {
      result.force = true
      continue
    }

    if (token === '--type') {
      result.type = normalizeType(argv[i + 1])
      i += 1
      continue
    }

    if (token === '--title') {
      result.title = argv[i + 1]
      i += 1
      continue
    }

    if (token.startsWith('--type=')) {
      result.type = normalizeType(token.slice('--type='.length))
      continue
    }

    if (token.startsWith('--title=')) {
      result.title = token.slice('--title='.length)
    }
  }

  return result
}

function normalizeType(value) {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (normalized === 'milestone' || normalized === 'milestone-summary') return 'milestone'
  return 'weekly'
}

function defaultTitle(type, date) {
  return type === 'milestone' ? `${date} Milestone Summary` : `${date} Weekly Summary`
}

function buildSummaryNote({ title, currentTimestamp, currentDate, summaryType }) {
  const summaryLabel = summaryType === 'milestone' ? 'Milestone' : 'Weekly'
  const promptLine = summaryType === 'milestone' ? 'Milestone name:' : 'Week of:'

  return `---
title: ${title}
tags:
  - agenthub
  - obsidian
  - ${summaryType}-summary
updated: ${currentTimestamp}
---

# ${title}

## Scope

- ${promptLine}
- Goal:

## Completed

- 

## Evidence

- 

## Risks / Blockers

- 

## Next Steps

- 

## Notes

- Generated on ${currentDate}.
- Use this note as the durable summary for the ${summaryLabel.toLowerCase()} review.
`
}

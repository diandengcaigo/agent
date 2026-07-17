import { access, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const vaultRoot = path.join(repoRoot, 'docs', 'obsidian')
const timestamp = new Date().toISOString()
const today = timestamp.slice(0, 10)
const notePath = path.join(vaultRoot, 'Notes', `${today}-daily-dev-log.md`)

const shouldForce = process.argv.includes('--force')

await mkdir(path.dirname(notePath), { recursive: true })

if (!shouldForce) {
  try {
    await access(notePath)
    console.log(`Daily note already exists: ${notePath}`)
    process.exit(0)
  } catch {
    // create a fresh note
  }
}

await writeFile(notePath, buildDailyDevLog(timestamp, today), 'utf8')
console.log(`Daily note written to ${notePath}`)

function buildDailyDevLog(currentTimestamp, currentDate) {
  return `---
title: ${currentDate} Daily Dev Log
tags:
  - agenthub
  - obsidian
  - daily-log
updated: ${currentTimestamp}
---

# ${currentDate} Daily Dev Log

## Focus

- 

## Work Done

- 

## Evidence

- 

## Verification

- 

## Follow-up

- 
`
}

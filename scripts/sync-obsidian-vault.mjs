import { mkdir, readdir, writeFile, copyFile, access } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const vaultRoot = path.join(repoRoot, 'docs', 'obsidian')

const timestamp = new Date().toISOString()
const today = timestamp.slice(0, 10)

const mirrorFiles = [
  'README.zh-CN.md',
  'OVERVIEW.md',
  'CLAUDE.md',
  'DESIGN.md',
  'CHANGELOG.md',
  path.join('docs', 'AI-COLLABORATION.md'),
  path.join('docs', 'paac-progress-home.md'),
  path.join('docs', 'paac-diff-ledger.md'),
  path.join('openspec', 'project.md'),
]

const mirrorDirs = [
  path.join('openspec', 'specs'),
  path.join('docs', 'audit'),
  path.join('docs', 'validation'),
  path.join('docs', 'v9'),
  path.join('docs', 'runbooks'),
  path.join('docs', 'security'),
  path.join('docs', 'research'),
]

const noteFiles = [
  {
    relativePath: path.join('Home.md'),
    content: buildHomeNote(timestamp),
  },
  {
    relativePath: path.join('Project-Map.md'),
    content: buildProjectMapNote(timestamp),
  },
  {
    relativePath: path.join('Development-Log.md'),
    content: buildDevelopmentLogIndex(timestamp, today),
  },
  {
    relativePath: path.join('Notes', `${today}-obsidian-retention-bridge.md`),
    content: buildRetentionNote(timestamp, today),
  },
  {
    relativePath: path.join('Templates', 'Daily-Note-Template.md'),
    content: buildDailyTemplate(),
  },
  {
    relativePath: path.join('Templates', 'Review-Note-Template.md'),
    content: buildReviewTemplate(),
  },
  {
    relativePath: path.join('Templates', 'Weekly-Summary-Template.md'),
    content: buildWeeklySummaryTemplate(),
  },
  {
    relativePath: path.join('Templates', 'Milestone-Summary-Template.md'),
    content: buildMilestoneSummaryTemplate(),
  },
]

async function main() {
  await mkdir(vaultRoot, { recursive: true })

  for (const relativePath of mirrorFiles) {
    const sourcePath = path.join(repoRoot, relativePath)
    const destPath = path.join(vaultRoot, relativePath)
    await copyTextFile(sourcePath, destPath)
  }

  for (const relativeDir of mirrorDirs) {
    await mirrorMarkdownTree(path.join(repoRoot, relativeDir), path.join(vaultRoot, relativeDir))
  }

  for (const note of noteFiles) {
    await writeTextFile(path.join(vaultRoot, note.relativePath), note.content)
  }

  await ensureDailyNote(vaultRoot, today, timestamp)

  await writeTextFile(path.join(vaultRoot, '.obsidian', 'app.json'), JSON.stringify({
    alwaysUpdateLinks: true,
    newLinkFormat: 'relative',
    showUnsupportedFiles: true,
  }, null, 2) + '\n')

  console.log(`Obsidian vault refreshed at ${vaultRoot}`)
}

async function copyTextFile(sourcePath, destPath) {
  await ensureParent(destPath)
  await copyFile(sourcePath, destPath)
}

async function writeTextFile(destPath, content) {
  await ensureParent(destPath)
  await writeFile(destPath, content, 'utf8')
}

async function ensureParent(filePath) {
  await mkdir(path.dirname(filePath), { recursive: true })
}

async function mirrorMarkdownTree(sourceDir, destDir) {
  const entries = await readdir(sourceDir, { withFileTypes: true })
  await mkdir(destDir, { recursive: true })

  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name)
    const destPath = path.join(destDir, entry.name)

    if (entry.isDirectory()) {
      await mirrorMarkdownTree(sourcePath, destPath)
      continue
    }

    if (entry.isFile() && entry.name.endsWith('.md')) {
      await copyFile(sourcePath, destPath)
    }
  }
}

async function ensureDailyNote(vaultRootPath, currentDate, currentTimestamp, overwrite = false) {
  const notePath = path.join(vaultRootPath, 'Notes', `${currentDate}-daily-dev-log.md`)
  if (!overwrite) {
    try {
      await access(notePath)
      return notePath
    } catch {
      // create the note when it does not exist
    }
  }

  await writeTextFile(notePath, buildDailyDevLog(currentTimestamp, currentDate))
  return notePath
}

function buildHomeNote(currentTimestamp) {
  return `---
title: AgentHub Obsidian Home
tags:
  - agenthub
  - obsidian
  - vault
updated: ${currentTimestamp}
---

# AgentHub Obsidian Home

This folder is the Obsidian vault mirror for AgentHub.

## Start Here

- [[Project-Map]]
- [[Development-Log]]
- [[Notes/${today}-obsidian-retention-bridge|Latest retention note]]

## Canonical Sources

- [[README.zh-CN]]
- [[OVERVIEW]]
- [[CLAUDE]]
- [[DESIGN|Design System]]
- [[CHANGELOG]]
- [[docs/AI-COLLABORATION|AI Collaboration]]
- [[docs/paac-progress-home|PAAC Progress Home]]
- [[docs/paac-diff-ledger|PAAC Diff Ledger]]
- [[docs/research/2026-07-17-agent-platform-reference-analysis|Agent Platform Reference Analysis]]
- [[openspec/project|OpenSpec Project]]

## Notes

- Use this vault for development notes, retros, and quick links to the live project files.
- The mirrored docs can be refreshed with \`pnpm obsidian:sync\`.
`
}

function buildProjectMapNote(currentTimestamp) {
  return `---
title: AgentHub Project Map
tags:
  - agenthub
  - map
updated: ${currentTimestamp}
---

# AgentHub Project Map

## Working Rules

- [[CLAUDE]]
- [[DESIGN|Design System]]
- [[OVERVIEW]]
- [[openspec/project|OpenSpec Project]]

## Development Records

- [[docs/AI-COLLABORATION|AI Collaboration]]
- [[docs/paac-progress-home|PAAC Progress Home]]
- [[docs/paac-diff-ledger|PAAC Diff Ledger]]
- [[CHANGELOG]]

## Research

- [[docs/research/2026-07-17-agent-platform-reference-analysis|Agent Platform Reference Analysis]]

## Documentation Surfaces

- [[README.zh-CN]]
- [[openspec/specs/core-domain/spec|core-domain]]
- [[openspec/specs/stream-events/spec|stream-events]]
- [[openspec/specs/message-parts/spec|message-parts]]
- [[openspec/specs/artifacts/spec|artifacts]]
- [[openspec/specs/adapters/spec|adapters]]
- [[openspec/specs/orchestrator/spec|orchestrator]]
- [[openspec/specs/tools/spec|tools]]
- [[openspec/specs/persistence/spec|persistence]]
- [[openspec/specs/frontend/spec|frontend]]
- [[openspec/specs/agent-builder/spec|agent-builder]]
- [[openspec/specs/platform-security/spec|platform-security]]
- [[openspec/specs/desktop-electron/spec|desktop-electron]]
- [[openspec/specs/conversation-context/spec|conversation-context]]
- [[openspec/specs/mobile-companion/spec|mobile-companion]]
- [[openspec/specs/project-workspace/spec|project-workspace]]
`
}

function buildDevelopmentLogIndex(currentTimestamp, currentDate) {
  return `---
title: AgentHub Development Log
tags:
  - agenthub
  - devlog
  - obsidian
updated: ${currentTimestamp}
---

# AgentHub Development Log

## Current Entry

- [[Notes/${currentDate}-daily-dev-log|${currentDate} Daily Dev Log]]
- [[Notes/${currentDate}-obsidian-retention-bridge|${currentDate} Obsidian retention bridge]]

## Source Notes

- [[docs/AI-COLLABORATION|AI Collaboration]]
- [[CHANGELOG]]
- [[docs/paac-progress-home|PAAC Progress Home]]
- [[docs/paac-diff-ledger|PAAC Diff Ledger]]
- [[docs/research/2026-07-17-agent-platform-reference-analysis|Agent Platform Reference Analysis]]

## How to Use

- Add a new note under \`Notes/\` for each work session.
- Keep the canonical implementation in the repo, and use the vault for narrative records, summaries, and links.
- Refresh mirrored sources with \`pnpm obsidian:sync\`.
`
}

function buildRetentionNote(currentTimestamp, currentDate) {
  return `---
title: Obsidian Retention Bridge
tags:
  - agenthub
  - obsidian
  - retention
updated: ${currentTimestamp}
---

# Obsidian Retention Bridge

Date: ${currentDate}

## What Was Added

- A self-contained Obsidian vault mirror at \`docs/obsidian/\`.
- Linked copies of the main project docs and current development records.
- A sync script so the vault can be refreshed instead of hand-copied.

## Mirrored Sources

- \`README.zh-CN.md\`
- \`OVERVIEW.md\`
- \`CLAUDE.md\`
- \`DESIGN.md\`
- \`CHANGELOG.md\`
- \`docs/AI-COLLABORATION.md\`
- \`docs/paac-progress-home.md\`
- \`docs/paac-diff-ledger.md\`
- \`docs/runbooks/*.md\`
- \`docs/security/*.md\`
- \`docs/audit/*.md\`
- \`docs/validation/*.md\`
- \`docs/v9/*.md\`
- \`docs/research/*.md\`
- \`openspec/project.md\`
- \`openspec/specs/*.md\`

## Usage

1. Open \`docs/obsidian/\` as an Obsidian vault.
2. Keep daily work notes under \`Notes/\`.
3. Run \`pnpm obsidian:sync\` whenever the mirrored docs change.
4. Use \`pnpm obsidian:today\` for daily notes and \`pnpm obsidian:summary\` for weekly or milestone summaries.

## Follow-ups

- If you want, the next step can mirror more live records, such as audit, validation, or release notes, into the same vault.
`
}

function buildDailyTemplate() {
  return `---
title: Daily Note Template
tags:
  - template
  - obsidian
---

# {{date}} Daily Note

## Focus

- 

## Changes

- 

## Verification

- 

## Follow-up

- 
`
}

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

function buildReviewTemplate() {
  return `---
title: Review Note Template
tags:
  - template
  - review
  - obsidian
---

# Review Note

## Scope

- 

## Findings

- 

## Decision

- 

## Evidence

- 
`
}

function buildWeeklySummaryTemplate() {
  return `---
title: Weekly Summary Template
tags:
  - template
  - obsidian
  - weekly-summary
---

# Weekly Summary

## Scope

- Week of:
- Goal:

## Completed

- 

## Evidence

- 

## Risks / Blockers

- 

## Next Week

- 
`
}

function buildMilestoneSummaryTemplate() {
  return `---
title: Milestone Summary Template
tags:
  - template
  - obsidian
  - milestone
---

# Milestone Summary

## Milestone

- Name:
- Date:
- Outcome:

## Delivered

- 

## Verification

- 

## Open Items

- 

## Follow-up

- 
`
}

await main()

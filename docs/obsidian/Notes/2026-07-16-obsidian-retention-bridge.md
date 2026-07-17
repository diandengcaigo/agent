---
title: Obsidian Retention Bridge
tags:
  - agenthub
  - obsidian
  - retention
updated: 2026-07-16T17:39:17.518Z
---

# Obsidian Retention Bridge

Date: 2026-07-16

## What Was Added

- A self-contained Obsidian vault mirror at `docs/obsidian/`.
- Linked copies of the main project docs and current development records.
- A sync script so the vault can be refreshed instead of hand-copied.

## Mirrored Sources

- `README.zh-CN.md`
- `OVERVIEW.md`
- `CLAUDE.md`
- `DESIGN.md`
- `CHANGELOG.md`
- `docs/AI-COLLABORATION.md`
- `docs/paac-progress-home.md`
- `docs/paac-diff-ledger.md`
- `docs/runbooks/*.md`
- `docs/security/*.md`
- `docs/audit/*.md`
- `docs/validation/*.md`
- `docs/v9/*.md`
- `docs/research/*.md`
- `openspec/project.md`
- `openspec/specs/*.md`

## Usage

1. Open `docs/obsidian/` as an Obsidian vault.
2. Keep daily work notes under `Notes/`.
3. Run `pnpm obsidian:sync` whenever the mirrored docs change.
4. Use `pnpm obsidian:today` for daily notes and `pnpm obsidian:summary` for weekly or milestone summaries.

## Follow-ups

- If you want, the next step can mirror more live records, such as audit, validation, or release notes, into the same vault.

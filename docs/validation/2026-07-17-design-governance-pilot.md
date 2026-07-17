---
title: DESIGN.md Governance Pilot Validation
date: 2026-07-17
status: pass-with-warnings
tags:
  - agenthub
  - validation
  - design-system
  - accessibility
---

# DESIGN.md Governance Pilot Validation

## Scope

- Root `DESIGN.md` derived from the current UI tokens and the existing UI refresh OpenSpec.
- Version-pinned `@google/design.md@0.3.0` development dependency.
- `pnpm design:lint` command.
- Obsidian canonical-source mirror and navigation.

## Results

| Check | Result | Evidence |
|---|---|---|
| Official parser and schema | PASS | `pnpm design:lint` exits 0 |
| Required section order | PASS | Brand, colors, typography, layout, elevation, shapes, components, do/don'ts |
| Token references | PASS WITH WARNINGS | No broken references or parse errors |
| Obsidian mirror | PASS | Source and mirrored `DESIGN.md` SHA-256 match after sync |
| Package pin | PASS | `@google/design.md` is fixed to `0.3.0` |

## Findings

### DG-001: Primary action contrast

The current light-mode primary combination maps to Byte Blue `#3370FF` with a near-white foreground. The official linter calculates a `4.10:1` contrast ratio, below the WCAG AA `4.5:1` minimum for ordinary text.

This pilot intentionally records the drift instead of changing the global brand token inside a documentation/tooling change. A UI remediation should compare at least these options in the browser:

1. Darken the primary action fill while retaining `#3370FF` for non-text focus and selection accents.
2. Use a larger/bolder label only where the control legitimately qualifies as large text; do not treat this as the general fix.
3. Introduce an accessible action token and migrate shared button primitives with visual regression coverage.

Recommended option: **3**, because it separates brand accent from text-bearing action surfaces without recoloring every selected state.

### DG-002: Semantic and dark tokens are not bound to component entries

The alpha linter reports several semantic, focus, and dark-mode tokens as orphaned because the current DESIGN.md component schema only recognizes a narrow set of component sub-token names. The tokens remain normative because they map to live CSS variables and are used outside the small component table.

Do not remove these tokens merely to obtain zero warnings. Revisit the component mappings when the upstream alpha schema adds border, focus, state, and theme-aware component fields.

## Gate Decision

The pilot is accepted as **PASS WITH WARNINGS**:

- No parser, schema, section-order, reference, or command failure exists.
- The warnings expose existing accessibility and alpha-schema limitations.
- UI color remediation remains a separate, browser-verified change.

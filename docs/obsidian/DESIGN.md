---
version: alpha
name: AgentHub Operator Workspace
description: A dense, local-first collaboration workspace for human and AI operators.
colors:
  surface: "oklch(0.985 0.012 255)"
  on-surface: "oklch(0.165 0.02 255)"
  surface-container: "oklch(1 0 0)"
  on-surface-container: "oklch(0.165 0.02 255)"
  primary: "oklch(0.591 0.222 263.57)"
  on-primary: "oklch(0.985 0 0)"
  secondary: "oklch(0.961 0.01 255)"
  on-secondary: "oklch(0.24 0.03 255)"
  muted: "oklch(0.961 0.01 255)"
  on-muted: "oklch(0.52 0.02 255)"
  accent: "oklch(0.955 0.015 255)"
  on-accent: "oklch(0.205 0.02 255)"
  destructive: "oklch(0.652 0.232 30.51)"
  on-destructive: "oklch(0.985 0 0)"
  outline: "oklch(0.905 0.01 255)"
  focus-ring: "oklch(0.591 0.222 263.57)"
  dark-surface: "oklch(0.12 0.02 255)"
  dark-on-surface: "oklch(0.985 0.01 255)"
  dark-surface-container: "oklch(0.17 0.02 255)"
  dark-outline: "oklch(1 0 0 / 10%)"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: 24px
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: -0.015em
  headline-md:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: 18px
    fontWeight: 650
    lineHeight: 1.35
  body-lg:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
  caption:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.35
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, Liberation Mono, monospace"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.55
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 10px
  lg: 14px
  xl: 18px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  panel-gap: 12px
  panel-padding: 16px
  page-padding: 24px
components:
  surface-panel:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface-container}"
    rounded: "{rounded.lg}"
    padding: "{spacing.panel-padding}"
  surface-panel-muted:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 8px 14px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 8px 14px
  input-field:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface-container}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 8px 12px
  status-chip:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: 4px 8px
---

# AgentHub Design System

## Brand & Style

AgentHub is an operator workspace, not a generic marketing dashboard. It should feel precise, calm, technical, and active without becoming visually noisy. The interface keeps the existing project-first shell: navigation and context on the left, the primary conversation or task surface in the center, and evidence, artifacts, or utility detail on the right.

The visual language is editorial rather than ornamental. Hierarchy comes from composition, typography, tonal layering, and a restrained Byte Blue accent. Dense operational content remains readable and scannable. Atmospheric backgrounds and motion provide orientation at the shell level, never decoration inside every card.

## Colors

The light canvas uses a cool near-white `surface`; content sits on white `surface-container` panels. `primary` is Byte Blue and is reserved for the current location, focused control, primary action, selected state, and trusted progress. It must not tint every icon, heading, or container.

Semantic red is reserved for destructive actions and blocking failures. Neutral and muted layers separate utility content without creating a wall of bordered gray boxes. Dark mode preserves the same hierarchy with deep blue-black surfaces rather than pure black.

Every foreground/background pair must meet WCAG contrast requirements. Never communicate task, approval, security, or release status by color alone; pair color with text, iconography, or shape.

## Typography

Typography favors compact operator readability. The existing sans stack remains canonical so desktop, web, and local/offline builds render consistently. Monospace is reserved for commands, paths, identifiers, diffs, logs, and code.

Headings act as navigation anchors, not oversized hero copy. Body text normally uses 14px in dense work surfaces and 16px for long-form reading. Labels remain sentence case unless a protocol or external identifier requires exact casing. Avoid excessive bold text; use weight to distinguish current focus and primary actions.

## Layout & Spacing

The desktop shell preserves the existing sidebar, primary workspace, and optional right utility surface. Information density is intentional: use the 4px/8px-derived spacing scale, group related controls, and prefer one strong enclosing panel over many nested cards.

The primary work surface receives the largest share of width. Utility surfaces may collapse or become drawers, but the current task/conversation context and primary action must remain visible. On mobile, columns become sequential surfaces with explicit back navigation; do not compress the desktop three-column layout into unreadable narrow panes.

## Elevation & Depth

Depth uses tonal surfaces, thin borders, restrained blur, and broad low-opacity shadows. The `surface-panel`, `surface-panel-strong`, and `surface-panel-soft` utilities in `src/app/globals.css` are the canonical vocabulary.

Atmospheric radial gradients belong to the page canvas or workspace shell. Blur is limited to major panels and overlays; repeated translucent cards inside a blurred panel create visual noise and should be avoided. Modals, popovers, and selected work areas may use stronger separation, but shadows must not compete with content.

## Shapes

The default radius is 10px. Inputs, buttons, task rows, and panels share this restrained softness. Larger 14px to 18px radii are reserved for major shell surfaces and dialogs. Pills are limited to compact status, filters, participants, and tags; full-width controls must not become capsules by default.

Iconography uses Lucide with consistent stroke weight and familiar metaphors. Icons supplement labels in consequential actions rather than replacing them.

## Components

Primary buttons use Byte Blue only for the dominant action in a local decision area. Secondary and ghost actions remain neutral. Destructive actions require explicit wording and, when irreversible, confirmation.

Task, approval, audit, and agent status components must expose all meaningful states: loading, queued, running, blocked, awaiting approval, failed, completed, empty, disabled, and stale where applicable. A status badge cannot be the only evidence; show timestamps, actor, reason, or next action when the workflow depends on them.

Conversation and task content should favor readable rows, timelines, and grouped sections over interchangeable card grids. Code, terminal output, diffs, and artifacts retain their specialized viewers. Do not flatten them into prose panels.

Motion is sparse and functional. Use staged shell entry, focus transitions, and state-change emphasis only when they improve orientation. Respect `prefers-reduced-motion`; avoid perpetual motion near logs, diffs, approvals, or active agent output.

## Do's and Don'ts

**Do:**

- Preserve the established shell and project-first workflow.
- Use Byte Blue as a state and action signal, not a background theme.
- Keep dense operational information scannable with alignment and grouping.
- Design and verify light, dark, desktop, mobile, loading, empty, error, and disabled states.
- Use the shared CSS tokens and primitives before creating local one-off styles.
- Attach visual changes to browser evidence and accessibility checks.

**Don't:**

- Do not replace AgentHub with a generic SaaS dashboard, landing page, or chat clone.
- Do not default to purple gradients, neon glows, excessive glass, or a grid of identical cards.
- Do not animate every icon, button, message, or streaming update.
- Do not hide core actions behind hover-only affordances or unlabeled icons.
- Do not reduce information density by removing evidence, timestamps, status, or workflow context.
- Do not introduce a second component library or styling system alongside Tailwind and shadcn/ui.

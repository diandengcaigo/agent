## Why

AgentHub already has the right functional primitives, but the current UI reads as a collection of operational panels rather than a cohesive product surface. The layout is serviceable; it does not yet feel intentional or differentiated.

The user wants to use `DavidHDev/react-bits` as a design reference. That library is a good fit for high-level visual treatment, motion accents, and atmospheric backgrounds, but it should not replace AgentHub's business UI or architecture. The right move is to treat it as a visual language source and redesign the working surface around it.

## What Changes

- Reframe the main workspace into a more intentional product layout with stronger hierarchy, spacing, and visual rhythm.
- Use `react-bits` as inspiration for background treatment, animated headers, and lightweight motion accents.
- Keep the existing business structure intact: conversation list, chat surface, file explorer, artifact preview, and approval surfaces remain the same functional areas.
- Introduce a clearer dashboard-style header and surface system so the workspace feels less like raw tooling and more like a polished collaboration product.
- Update the existing UI primitives and shared styling tokens first, then refit the major panels to the new visual language.
- Use GSAP React and GSAP Timeline for the motion layer so the implementation stays scoped, cleanup-safe, and sequenced instead of hand-rolled.
- Preserve responsive behavior and the current artifact/chat separation contract.

## Out Of Scope

- Replacing AgentHub's core interaction model.
- Adding a new UI dependency or importing `react-bits` as a runtime package without explicit implementation approval.
- Rewriting server routes, persistence, or stream event contracts.
- Changing the actual agent/workflow feature set.

## Capabilities

### Modified Capabilities

- `frontend`: Refresh the main workspace visual system, panel hierarchy, and interaction polish while preserving existing state and stream contracts.

## Impact

- `src/app/page.tsx`: likely needs a new workspace shell or updated composition for the main layout.
- `src/app/globals.css`: likely needs new theme tokens, background layers, and motion utilities.
- `src/components/sidebar.tsx`: likely needs visual restructuring to match the new shell.
- `src/components/chat-panel.tsx`: likely needs header and surface treatment updates.
- `src/components/artifact-preview-panel.tsx`: likely needs palette and frame adjustments to fit the refreshed system.
- Shared buttons, tabs, cards, badges, and dialogs may need consistent visual tuning.
- `openspec/specs/frontend/spec.md` may need a small contract update if the new layout introduces any explicit UI behavior worth standardizing.

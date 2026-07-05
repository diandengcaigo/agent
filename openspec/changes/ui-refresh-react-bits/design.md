## Context

The current AgentHub UI is already functionally dense:

- a left sidebar for conversations, artifacts, agents, and analytics
- a central chat workspace with tool approvals and task events
- a right-side artifact preview panel
- a file explorer and several modal workflows

That architecture is sound. The redesign should not flatten it into a generic SaaS shell. Instead, it should make the existing structure feel more deliberate and more visually coherent.

`react-bits` is best treated as a visual and motion reference set. The useful parts are:

- atmospheric or animated background treatments
- subtle motion for hero-like headers, section transitions, and focus states
- card and surface compositions with more character than standard admin UI patterns

For the actual implementation, use the installed GSAP skills:

- `gsap-react` for client-only React animation setup, refs, and cleanup-safe hooks
- `gsap-timeline` for sequencing shell entry, panel reveal, and state transitions

This keeps the motion layer explicit and maintainable while still matching the expressive feel implied by `react-bits`.

It is not a good fit as a direct replacement for AgentHub's interaction primitives, because AgentHub depends on local collaboration workflows, approval queues, artifact editing, and stream-driven state.

## Goals / Non-Goals

**Goals:**

- Give AgentHub a more polished, product-grade visual identity.
- Improve hierarchy between navigation, primary work area, and utility surfaces.
- Make the layout feel lighter without removing information density.
- Add motion and background treatment only where it improves orientation or perceived quality.
- Keep the existing functional split between chat, files, approvals, and artifacts.
- Preserve mobile behavior and the current sidebar/drawer model.

**Non-Goals:**

- Redesigning the information architecture from scratch.
- Changing the conversation, artifact, or approval flows.
- Introducing visual effects that make dense operational content harder to read.
- Adding a dependency just because the reference library is external and attractive.

## Decisions

### 1. Keep the functional shell, replace the visual language

The app already has the right major regions. The redesign should keep:

- sidebar navigation
- central conversation workspace
- right-side artifact preview
- file explorer / approval / modal stack

What changes is the presentation: spacing, color layering, surface treatment, typography, and motion.

### 2. Use `react-bits` as reference, not as a hard dependency

The library can inform:

- animated or gradient backgrounds for the workspace shell
- expressive section headers
- hover and focus motion patterns
- card framing and depth

If a later implementation copies a specific component idea, it should be adapted to AgentHub's existing stack rather than imported wholesale.

### 3. Keep the design system local

AgentHub already uses Tailwind, shadcn/ui, and custom CSS tokens. The redesign should extend those primitives instead of introducing a parallel styling system.

That means:

- new CSS variables or utility layers for shells and surfaces
- modest animation helpers
- consistent use of existing shared components

No new design library is needed for the first pass.

### 4. Prioritize the main working surface

The first pass should focus on the main day-to-day workspace:

- sidebar
- chat panel
- artifact preview
- the header strip and action row

Secondary surfaces like dialogs and admin pages should follow the new visual rules afterward.

### 5. Motion should be sparse and functional

Motion should help users orient, not decorate every interaction. Good candidates:

- page shell entry
- section reveal or selection emphasis
- active tab / active surface transitions
- background shimmer or gradient drift that stays subtle

The implementation should favor scoped GSAP timelines over ad hoc CSS animation when the motion involves multiple surfaces or staged reveals.

Avoid noisy or repetitive animation on every icon or button.

## Proposed Visual Direction

The target feel is:

- more editorial than dashboard-default
- more composed than a typical admin panel
- still technical, but less gray and boxy

Recommended treatment:

- a slightly atmospheric background instead of a flat fill
- stronger panel separation with softer depth cues
- clearer “main surface” vs “utility surface” hierarchy
- tighter use of accent color for state, not for everything
- deliberate typography scale so headers feel like anchors rather than labels

## Risks / Trade-offs

- Overstyling can reduce legibility in dense agent outputs.
- Motion can become distracting if applied too broadly.
- A visual refresh that does not touch shared primitives will drift across components.
- If implementation starts before the shell rules are fixed, the result will look inconsistent.

## Rollout Plan

1. Define the shell and surface vocabulary in global styles.
2. Refresh the main app frame and panel hierarchy.
3. Align shared primitives used by sidebar, chat, and artifact surfaces.
4. Tune dialogs and secondary panels to the same system.
5. Validate responsive behavior and readability on dense conversation states.

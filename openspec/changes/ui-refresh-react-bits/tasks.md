## 1. Visual System And Shell

- [x] 1.1 Define the refreshed workspace shell in global styles and shared layout primitives.
- [x] 1.2 Add or refine color, depth, and background tokens so the UI can carry a more editorial visual language.
- [x] 1.3 Add a minimal motion layer for subtle entry, selection, and surface emphasis.
- [x] 1.4 Implement the motion layer with GSAP React plus GSAP Timeline for cleanup-safe, sequenced animation.

## 2. Main Workspace Panels

- [x] 2.1 Recompose the main page layout so the workspace reads as a coherent product surface.
- [x] 2.2 Refresh the sidebar hierarchy, header row, and utility actions.
- [x] 2.3 Update the chat panel framing, tab strip, and message area to match the new surface system.
- [x] 2.4 Align the artifact preview panel and file explorer with the refreshed shell.

## 3. Shared Components

- [x] 3.1 Tune shared buttons, tabs, badges, cards, dialogs, and popovers to the new visual language.
- [x] 3.2 Make sure empty states, loading states, and approval cards still read clearly under the new styling.
- [x] 3.3 Preserve mobile responsiveness and drawer behavior.

## 4. Validation And Spec Sync

- [x] 4.1 Update `openspec/specs/frontend/spec.md` if the redesign introduces any explicit behavior worth contracting.
- [x] 4.2 Run targeted UI verification on the main workspace, artifact preview, and responsive sidebar.
- [x] 4.3 Check that the redesign does not alter stream, artifact, or approval semantics.
- [x] 4.4 Verify the new GSAP-driven motion runs only on the client and cleans up on unmount.

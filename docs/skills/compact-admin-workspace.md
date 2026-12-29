# Compact mobile admin chooser

Julio asked for all chooser actions to fit on one phone screen with aligned buttons. `WorkspaceHome` uses a single column of short labels, with full-width install and sign-out actions below the primary links. The admin shell’s dynamic viewport minimum and chooser-only safe-area padding leave short or enlarged screens scrollable. Desktop descriptions and role routing stay intact.

## Acceptance criteria

- In an authenticated, locally built admin at 320×568, 375×667 and 390×844, all five browser actions fit within the portrait visual viewport with no scroll. Standalone has four actions and no empty install row. Cover PT/EN in WebKit, consistent gutters, keyboard focus and targets of at least 44×44 CSS pixels.
- Safari install help opens on request; the other actions remain reachable while it is open. Leave native prompts and access rules unchanged. A restricted account never sees the full workspace choices.
- The desktop chooser retains the descriptions, workspace links and sign-out. Very short or enlarged views reflow and remain scrollable without hiding controls.

Run `pnpm --filter tropical-nomads-admin build` and `pnpm --filter tropical-nomads-admin test`. For browser QA, serve the production build on loopback with disposable accounts; do not use live credentials.

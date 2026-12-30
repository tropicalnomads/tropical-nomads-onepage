# Mobile admin workspace menu

Julio asked for a clearer mobile admin menu. `AdminShell` shows the workspace and current section side by side with a labeled menu control. The disclosure lists workspace destinations in one column, marks the active link, and separates workspace switching from sign-out. On phones the same disclosure also contains [individual event links](admin-mobile-event-header.md). Door staff see only their two destinations; designers keep direct Social and sign-out controls. Desktop navigation, route guards, event forms, and the public site stay unchanged.

- Problem: On narrow phones the header omitted the current section and the cramped disclosure stayed open after Escape or an outside tap.
- Options: Widen the existing disclosure, replace it with a modal drawer, or keep a native disclosure and improve its layout and dismissal.
- Why: The disclosure preserves link and form semantics, works on first render, and can leave the destination visible with its pending indicator until navigation commits.

## Acceptance criteria

- In EN/PT on narrow iPhone browser and simulated standalone, the current section and all workspace links are legible, with aligned 44 px controls and no horizontal overflow. A short viewport can scroll the menu.
- Menu responds to touch and keyboard, shows visible focus, returns focus on Escape, and closes on an outside tap or completed navigation. It keeps existing pending feedback for navigation and sign-out.
- Admin, door, and designer destinations and signed-out or denied redirects stay unchanged; desktop keeps the sidebar and the compact event header's dropdown.
- Run `pnpm --filter tropical-nomads-admin build`, `pnpm --filter tropical-nomads-admin test`, and the loopback production WebKit scenario documented in `apps/admin/test/admin-mobile-menu.browser.mjs`. Use only disposable sessions and fixture data.

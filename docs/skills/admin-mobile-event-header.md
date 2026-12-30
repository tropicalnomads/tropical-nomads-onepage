# Mobile individual event header

Julio asked to remove the standalone Event sections control beside the Events overview link. `EventWorkspace` supplies the filtered, localized section links to the existing `AdminShell` Menu on phones and keeps the desktop sidebar. Lists and all other event pages keep their routes, behavior, and access rules.

Build the production admin and run the authenticated loopback WebKit tests in `apps/admin/test/event-sections.browser.mjs`.

## Acceptance criteria

- At 320px in English and Portuguese, the back link has no section control beside it. All existing sections are reachable inside Menu, including Lists; the active link is marked and no horizontal scrolling is needed.
- Menu keeps its keyboard, scroll, dismissal, and pending-navigation behavior. Promoted events and productions keep their existing link sets.
- The desktop sidebar, workspace navigation, and event permissions remain unchanged.

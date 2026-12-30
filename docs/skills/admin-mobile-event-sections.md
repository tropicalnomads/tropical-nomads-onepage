# Mobile event sections

Julio asked for a better mobile workflow across the individual event sections, starting with Lineup. Open sections from the [workspace Menu](admin-mobile-event-header.md) on phones. Use the stage shortcuts, inline editors and explicit reorder controls for Lineup; leave drag and arrow-key reordering available. Keep complete labels and amounts visible at 320px with 44px primary controls.

The managed-event entry point is `apps/admin/app/admin/events/[id]/page.tsx`; unlinked productions share panels through `apps/admin/app/production/[id]/page.tsx`. Keep Dashboard, draft setup and schedule-field behavior intact. Presentation must not change roster/check-in permissions, ordering, closing-time inheritance, confirmation behavior, recorded amounts, or writes.

Build the production admin and run `apps/admin/test/event-sections.browser.mjs` as documented in its header. The suite uses a loopback API, synthetic sessions and WebKit; it does not write to the live event store.

Acceptance: every menu route is usable at 320px in English and Portuguese with populated and empty events; lineup stage, set, closing, B2B and booking workflows preserve their payloads and still work with keyboard and touch; errors preserve unsaved input, pending writes are guarded, and signed-out and restricted roles cannot use admin event sections.

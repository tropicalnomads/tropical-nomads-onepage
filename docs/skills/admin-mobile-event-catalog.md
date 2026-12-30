# Mobile admin Event Catalog

Julio asked for the admin Event Catalog to work on phones. Open Event Catalog from the Events workspace, or go to `/admin/events` (`/admin` also redirects there). `AdminFrame`, `AdminHub`, and `AdminEventList` provide the catalog UI; only the promoted branch of the linked Details screen uses the catalog-specific responsive layout.

All events shows the existing Coming up (drafts and future published), Ended, Promoted, and spreadsheet sections in the same order. Search matches names, venues, and artists across those sections without requiring accents. The Show selector narrows to a section; the draft/published/ended summary counts owned events and is shown in the unfiltered catalog. Search only processes data the authorized catalog already loaded.

Problem: the three-column flyer row left little room for names and venues on phones.
Options: truncate metadata or move the date into the text column and keep the flyer as a small thumbnail.
Why: the catalog stays scannable while preserving the original dates, status, and ticket information.

Run the production build and the authenticated loopback WebKit suite as documented in `apps/admin/test/event-catalog.browser.mjs`. Set `EVENT_CATALOG_SCREENSHOT` to capture the synthetic 390 × 844 catalog.

## Acceptance checks

- EN/PT at 320, 375, 390, and desktop: the title, New event, search, and view selector fit; controls are keyboard accessible with visible focus and minimum 44 px touch targets on phones.
- All four sections are searchable, including long titles and venues with or without flyers/dates. Dates, statuses, venue, ticket price/capacity, and cancelled imports remain readable. Preserve ordering, destination links, and filter reset.
- Empty, archive-only, no-results, loading, and retryable errors remain distinct. Signed-out, door, regular accounts, and designers cannot load the private catalog data.
- Existing New event draft reuse, native and spreadsheet dashboards, promoted read-only event fields, promotion-link saves, artist links, and guarded deletion still follow their original routes and actions. Leave the overview, individual dashboards, artist profiles, Bookings, Shop, shared shell, and public event listings unchanged.

# Event Catalog search and views

On `/admin/events`, search by event name, venue, or artist and narrow with Show. A multi-word search can match across fields and ignores accents and case. Clear search keeps the current view; Reset filters restores the full catalog. Search and view selection stay on the page and do not send requests or change records.

The view keys and matching logic live in `apps/web/src/admin/event-catalog.ts`. `apps/web/src/components/AdminEventList.tsx` defines the EN/PT labels and maps each group without changing the existing event-phase logic or routes.

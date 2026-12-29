# Individual event dashboard on iPhone

Julio asked for a more compact dashboard and better mobile buttons. `apps/admin/src/components/EventWorkspace.tsx` and `EventOverview.tsx` keep the event context, shortcuts, finance, ticketing, attention, tasks and schedule readable at phone widths. This is the individual dashboard, not the `/events` overview.

Keep complete amounts, labels, dates, and status visible; keep 44px touch targets and visible keyboard focus. Preserve the desktop layout, English and Portuguese, event-section access, and confirmation and pending behavior for publishing, unpublishing, and deleting.

Build the production admin and run the loopback WebKit harness in `apps/admin/test/event-dashboard.browser.mjs`. It uses synthetic accounts and events, checks dashboard layout, actions and access, and rejects API writes.

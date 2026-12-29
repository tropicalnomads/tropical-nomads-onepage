# Admin Events overview on iPhone

The admin `/events` overview in `apps/admin/src/components/YearHome.tsx` aligns the year choices with New event, groups the year result and ticket metrics, and gives the spotlight and feed rows room for dates, amounts, and complete titles. Julio asked for a more compact mobile overview.

Keep the feed scrollable, preserve 44px targets and visible keyboard focus, and keep both English and Portuguese labels, status, metrics, and destinations. The desktop overview keeps its wide layout.

For the Ended feed’s mobile metrics grid, see [Compact past-event cards on mobile](admin-mobile-past-event-cards.md).

Build and start `tropical-nomads-admin` against the synthetic loopback fixture as documented in `apps/admin/test/events-overview.browser.mjs`. The opt-in WebKit test covers 320×568, 375×667, and 390×844 in browser and simulated standalone, plus desktop, authenticated links, and role redirects.

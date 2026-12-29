# Compact past-event cards on mobile

Julio asked to improve the mobile Events view.

The Ended feed in `apps/admin/src/components/YearHome.tsx` puts recorded net in the same mobile grid as the other available metrics. Keep net sign and currency, unknown metrics omitted, complete event details, and the full-card link and focus ring. The wider card, upcoming events, and loading stay unchanged.

Run the loopback WebKit test in `apps/admin/test/events-overview.browser.mjs`. It checks that costs and net share a row on iPhone sizes in English and Portuguese, including signed EUR and GBP values, long titles, missing metrics, targets, links, and desktop placement. Set `PAST_EVENTS_SCREENSHOT` for evidence from the synthetic history year.

# Keep the Social board usable with legacy post dates

The owner reported that opening Social Media broke the admin page.

- Problem: Stored social posts can carry date strings that `Intl.DateTimeFormat` cannot format. Rendering one can abort the entire calendar.
- Options: Rewrite or discard old posts, or handle invalid dates in the board.
- Why: The calendar only places posts with real calendar days. The list still shows undated posts with an invalid-date label so staff can open and correct them. Storage and access are unchanged.

The board date check lives in `apps/admin/src/social-board.ts`. Run `pnpm --filter tropical-nomads-admin test`.

## Acceptance criteria

- Navigation to `/social` and hard reload show the board even with malformed and impossible dates in a mixed set of posts.
- A valid post still appears on the proper day. Invalid dates are not placed on the calendar; **View in list** leads to the original post, without changing its saved date or permissions.
- Links open the existing brief, and the Bookings category, artwork and Share controls remain available. No live drafts or publication statuses are changed through QA.

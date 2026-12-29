# Mobile social post editor

Open an existing or newly created Social draft. The Description step groups date and time together, and Post settings pairs format/category and the two deadlines. The editor keeps native date controls and lets you scroll to Save after the settings on mobile; desktop keeps the sticky Save bar. `PostBrief*` owns the editor layout; the board and new-draft chooser have their own layouts.

- Problem: On iPhone the date controls exceeded their columns, and the floating Save action covered the description.
- Options: Keep floating Save and account for its height throughout the overlay, or place Save in the normal scroll flow on mobile.
- Why: One scrolling surface works with disclosures, focus and the keyboard without covering other controls.

## Acceptance criteria

- In authenticated production-build WebKit at 320×568 and 390×844, all three native dates fit their columns, mobile tap targets remain usable, and Copy and Save render without covering content.
- A new and an existing draft retain edits through disclosure and step switches. Invalid required dates reopen their settings; valid saves retain the edits on reload. Test with disposable local data.
- Verify EN/PT, keyboard navigation, artwork and sharing access, and the desktop layout. Run `pnpm --filter tropical-nomads-admin build` and `pnpm --filter tropical-nomads-admin --filter tropical-nomads-api --filter tropical-nomads-shared test`.

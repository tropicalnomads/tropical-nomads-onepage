# Mobile Events Artists directory

Julio asked for a compact Artists directory in the mobile Events workspace. `ArtistDirectory.tsx` aligns the two hero actions, lays out catalog filters and counts in a two-column grid above search, and keeps each artist's booking link beside their profile on phones. Events at 640 px and up and the Bookings workspace keep their existing layouts.

Run the production admin and authenticated loopback WebKit suite as described in `apps/admin/test/events-artists.browser.mjs`. Set `EVENTS_ARTISTS_SCREENSHOT` for a 390 px screenshot using synthetic artists only.

## Acceptance checks

- At 320 and 390 px in EN and PT, keep the Events/Artists workspace header, compact hero, equal actions, clear selected filter and counts, and full-width search. Keep controls at least 44 px with visible focus and no horizontal scroll, including with long names and genres.
- Keep profile and booking links separate, the artist thumb, flag, metadata and empty fallbacks. At 390 × 844, at least five ordinary artist rows should fit fully on screen with the catalog controls visible.
- Preserve catalog counts, grouping, and accent-insensitive artist, country and genre search. Recover from no matches by switching to the full catalog without clearing the query.
- Preserve authorized Add artist, disabled saving and profile-opening feedback. Signed-out and non-admin sessions cannot add artists.
- Keep the desktop cards and the Bookings directory's default network filter, profile and booking links, next-tour and new-tour actions.

# Mobile admin artist details

Julio asked for a more compact individual artist page on iPhone. The Events profile (`/admin/artists/[id]`, `ArtistRecord`) leads with identity, Edit profile, and View bookings. Public links are a disclosure on phones; the profile sections and event history stay on the page. Booking details (`/bookings/artists/[id]`, `ArtistDesk`) keeps New tour beside the return to Artist profile, with separate next-gig and tour sections.

Problem: the shared gig list includes guest lineups, so the detail page could show another artist's event.
Options: change the shared agenda calculation or filter its result in this detail route.
Why: filtering here keeps unrelated gigs off the artist's page without dropping guest lineups from the shared agenda.

Run the production admin and authenticated loopback WebKit suite as documented in `apps/admin/test/artist-details.browser.mjs`. Set `ARTIST_DETAIL_SCREENSHOT` for the synthetic 390 × 844 profile capture. The existing `events-artists.browser.mjs` covers both directories and the shared Add artist dialog.

## Acceptance checks

- At 320 and 390 px in EN and PT, keep portrait or initial, artist name, existing metadata, and the clearly prioritized action together. Use 44 px controls with visible keyboard focus and no sideways scroll, even with unbroken names, genres, event titles, and media labels.
- Keep biography, public links and press kit, mixes, releases, projects, and events usable with or without data. Preserve upcoming/past grouping and links to event booking panels.
- Keep the authorized editor, deep-link opening, keyboard dismissal, save errors, duplicate-submit guard, refresh feedback, and guest creation redirect. Do not change server actions or role checks.
- Keep both workspaces' routes and desktop layouts, next gig, gig agenda, and new/manage tour links. Leave the artist directories, per-event booking editor, and public artist page unchanged.

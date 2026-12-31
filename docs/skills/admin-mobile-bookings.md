# Mobile admin Bookings

Julio asked for mobile UX across the Bookings workspace. The admin's `bookings.css` and Bookings screen components keep content within the phone viewport, with compact headers, aligned actions and filters, readable cards and forms, and scroll confined to the timelines. The shared workspace menu already had compact mobile navigation and is unchanged. The separate Events artist profile stays in Events; Bookings keeps its links to it.

## Route and form inventory

| Route | Screens and controls |
| --- | --- |
| `/bookings` | Gig agenda, counts, period and artist/country/year filters, search, gig and artist links |
| `/bookings/tours` | Tour search, default timeline, list with current/past filter, create link |
| `/bookings/tours/new` | Artist search and select, [in-context artist creation](bookings-tour-add-artist.md), month/exact date entry, availability, notes |
| `/bookings/tours/[id]` | Itinerary, edit disclosure, suggestions and outreach filters, status and note forms, offers, delete confirmation |
| `/bookings/parties` | Year, month, country, contact/type and list/timeline switches; Goabase import dates, fill/hunt and contact lead review |
| `/bookings/parties/new` | Friend party form with dates, location and organizer contacts |
| `/bookings/parties/[id]` | Our-party note, friend-party editor, imported contacts and `?edit=1`, overlapping tour offers |
| `/bookings/artists` | Group filters, search, roster/partner list with next tour and profile links, portal-based Add artist editor |
| `/bookings/artists/[id]` | Artist booking profile, upcoming gig and tour list, links to Events profile and new tour |
| `/bookings/mail` | Compose, party and tour offer variants, recipients, draft language, preview/history and send confirmation |

## Acceptance criteria

- On narrow WebKit phone viewports in EN/PT, controls have visible focus, main taps are 44 px tall, and only the timelines scroll horizontally. Long names, email addresses, notes and empty/error/loading states stay readable.
- Date and month fields remain native at 16 px without expanding their row. Delete and send keep their confirmation and pending guards, and support keyboard focus and Escape. Desktop keeps the existing navigation, data, forms and timelines.
- Run `pnpm --filter tropical-nomads-admin test` and the loopback production WebKit checks documented in `apps/admin/test/admin-mobile-bookings.browser.mjs`. Never use live credentials or data for mutation checks.

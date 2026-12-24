# Bookings contacts

Admin opens `/bookings/parties` for our shows, friend parties, and parties imported from Goabase. Import reads the Goabase list, then each party JSON and JSON-LD. Instagram comes from a profile URL in the organizer field, party text, or JSON-LD. Email comes from JSON-LD `organizer.email` or party text. The organizer website comes from organizer fields and is stored separately from the Goabase listing. A later import keeps contact details already saved.

Fill from Goabase on the parties page walks imported parties missing email, Instagram, or a website, in small batches. It writes only empty fields. If email is still missing and the Goabase detail data lists an organizer website, that page is read for an email. Search remaining uses Grok 4.3 web search when `XAI_API_KEY` is set. A guessed contact is stored as a lead only when the source page shows it. Approve fills an empty field. Reject drops the lead. Missing email, Missing Instagram, and Needs review filter the list.

An imported party opens on its details page. Available actions open the organizer website, Instagram, Goabase listing, or a new message in Booking Mail. Edit opens the contact form; Save or Cancel returns to details.

Contacts stay on the admin bookings desk. Door cannot open these screens. The public events file is unchanged.

Run `pnpm --filter tropical-nomads-shared test`, `pnpm --filter tropical-nomads-api test`, and `pnpm --filter tropical-nomads-admin test`.

The next change must not overwrite a typed contact, publish promoter emails, or save a guessed contact without review.

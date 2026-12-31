# Add a missing artist to a new tour

Julio asked to create a missing artist without leaving the new-tour form. On `/bookings/tours/new`, search the catalog, then use **Add artist** / **Adicionar artista** if the artist is missing. The standard artist editor opens over the draft. Saving adds and selects the shared catalog record; **Create tour** remains a separate action.

`TourForm` keeps the tour inputs mounted and uses the ID returned by the shared artist editor. The editor must remain a React sibling of the tour form so its portaled submit event does not reach that form.

- Problem: Artist creation normally derives a catalog ID from the name, and the general profile save can update that ID.
- Options: Reuse the upsert as-is, or reuse the validation and storage with an insert-only operation for this entry point.
- Why: The insert-only operation reports a conflict without changing an existing artist, even if a request is repeated.

## Acceptance criteria

- Active admins can add a missing artist from a new tour. Signed-out, revoked, and non-admin users cannot create through this path. Existing tour editing remains unchanged.
- Cancel and failed saves preserve the selected artist, search, precision, dates, availability and note. A pending artist save cannot be repeated or dismissed. Catalog conflicts do not overwrite existing profiles.
- Successful creation selects the canonical catalog ID and keeps the existing artist options. The tour is written only when the admin submits the tour form, using its current draft values.
- The flow works in English and Portuguese at 320px in WebKit and on desktop. Controls fit and are keyboard-accessible, the dialog restores focus, and existing tour creation, editing and saving still work.

Run `pnpm --filter tropical-nomads-admin test`, the fixture WebKit suite documented in `apps/admin/test/admin-mobile-bookings.browser.mjs`, and the artist API tests. For SQL coverage, use a disposable PostgreSQL instance as described in `docs/skills/frankfurt-database.md`; never run mutation checks against the shared database.

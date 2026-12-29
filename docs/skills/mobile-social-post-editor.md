# Mobile social post editor

Open an existing or newly created Social draft. On mobile, Publish date, Time and each deadline have their own full-width rows; format and category still share a row. Desktop keeps the side-by-side dates and sticky Save bar. `PostBrief*` owns the editor layout; the board and new-draft chooser have their own layouts.

- Problem: On iPhone the date controls exceeded their columns, and the floating Save action covered the description.
- Options: Keep floating Save and account for its height throughout the overlay, or place Save in the normal scroll flow on mobile.
- Why: One scrolling surface works with disclosures, focus and the keyboard without covering other controls.

- Problem: On an installed iPhone PWA, native date chrome overflowed grid columns even when desktop WebKit reported that the fields fit.
- Options: Keep narrow columns and tune native chrome, or stack the dates and contain their paint independently.
- Why: Full-width rows give localized dates room, and a separate clipping box prevents native chrome from painting over adjacent controls. The inputs still use `type="date"` and their original values; Time remains the existing text field.

## Acceptance criteria

- In authenticated production-build WebKit at 320×568 and 390×844, dates and Time align with the rest of the form. Repeat in simulated standalone mode and force oversized date controls to verify they cannot overlap or push out adjacent controls. Physical iOS is needed to verify the OS picker itself.
- A new and an existing draft retain edits through disclosure and step switches. Invalid required dates reopen their settings; valid saves retain the edits on reload. Test with disposable local data.
- Verify EN/PT, keyboard navigation, artwork and sharing access, and the desktop layout. Run `pnpm --filter tropical-nomads-admin build` and `pnpm --filter tropical-nomads-admin --filter tropical-nomads-api --filter tropical-nomads-shared test`.

Run the opt-in geometry regression with `node --test apps/admin/test/social-editor-dates.browser.mjs`. It needs Playwright WebKit (an external install can be resolved via `NODE_PATH`), a production admin on loopback (`SOCIAL_EDITOR_ORIGIN`), a disposable `SOCIAL_EDITOR_POST_ID` and `SOCIAL_EDITOR_ADMIN_SUB`, and the same test-only `ACCOUNT_SESSION_SECRET` used for the admin build and API. The regression never submits a valid form.

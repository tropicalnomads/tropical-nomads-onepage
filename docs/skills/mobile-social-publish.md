# Mobile social Publish

Open an admin Social draft and choose **Artwork**, or use **Add artwork** from Publish when a size is missing. Choose a file, check the preview, and tap Upload. HEIC/HEIF photos are converted to JPEG, and large still images are reduced as needed to fit the 4 MB image upload budget. Use **Retry upload** if a prepared file could not be saved.

- Problem: The deployed API wrote to the non-root container’s application directory before using its configured private bucket.
- Options: Provide a writable staging directory; write directly to the configured private bucket.
- Why: Direct storage avoids a redundant disk copy. The API validates the bytes and commits the asset record and versioned draft update together in PostgreSQL.

On narrow screens Publish shows one platform’s controls at a time; the wide layout shows all rows. These controls record activity completed elsewhere; they never publish to a network. Bookings (Agenciamento) is a manual Social category, independent of the Bookings desk. It does not generate campaign posts.

Run `pnpm --filter tropical-nomads-shared --filter tropical-nomads-api --filter tropical-nomads-admin test` and the same filters with `lint`. For browser QA use a loopback admin/API and disposable data, never a live draft.

## Acceptance criteria

- A JPEG with an empty MIME and a HEIC/HEIF photo preview, upload, and reload as readable private draft artwork. A large camera image is bounded before transport. Invalid or interrupted uploads are explained and leave the existing draft intact; a failed network upload can be retried.
- The hosted storage path needs no writable `social-files` directory; unauthenticated or unauthorized reads/uploads remain denied.
- In iPhone-size WebKit, platforms, statuses, URL entry, and 44 px actions remain readable without horizontal scrolling. All channel rows remain available at desktop width.
- Bookings can be selected when creating or editing a draft; it survives saving, filtering, and reloading without marking any channel published. Existing categories remain usable.

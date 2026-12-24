# Press-kit catalog

Harvest Drive kits onto `artists.json` and the Postgres artist table. Match names the same way lineup matching does. Keep an existing `links.pressKit` when the harvested URL differs. Add `id` when it is missing. Create a thin artist only when the name is new. Do not wipe bios.

Admin can run the harvest again from `/social`. The matcher lives in `packages/shared/src/events/presskit-catalog.ts`. The 2026 harvest list is `presskit-harvest-2026.ts`.

Run `pnpm --filter tropical-nomads-shared test` and `pnpm --filter tropical-nomads-api test`.

The next change must not call the full artist form save for a harvest, and must not drop an existing bio or photo.

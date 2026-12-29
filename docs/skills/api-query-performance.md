# API query performance

The Hono API keeps the production, Social and shared catalog responses fresh on every request. See `apps/api/src/sql-store.ts` for catalog snapshots, production crew fields and indexed Social lookups. Social sync reads and writes only the target party's posts; keep profile, assignment and version checks in place. There is no migration or response cache.

Problem: opening or editing a single record repeatedly fetched unrelated account, production and Social documents.
Options: tune the connection pool, cache responses, or narrow database work and reduce round trips.
Why: the seeded PostgreSQL measurements identified repeated queries and scans; scoping reads and writes reduces work without caching private data or changing the pool.

Run `pnpm --filter tropical-nomads-api lint` and `pnpm --filter tropical-nomads-api test`. To exercise SQL paths, seed a disposable PostgreSQL instance from `database/migrations` and `database/seed.mjs` and point `.env.test.local` at it. Never benchmark writes against Frankfurt.

Acceptance: scoped artwork and posts respect active designer assignments; an event sync leaves other parties untouched; stale production updates still fail; shared catalogs retain their envelopes, publication filters and sort order.

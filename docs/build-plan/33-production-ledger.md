# 33 — Production ledger

**Status:** done. A show has a private production record. Admin can create it. Door and user cannot read it.

## Outcome

The API stores productions in `data/operational/productions.json`, or in the `production` table when PostgreSQL is in use. Each save sends the version it read. A stale version is refused. Amounts are integer cents.

## Depends on

- [09 — Security baseline](09-security-baseline.md).
- [11 — Private operational data](11-private-operational-data.md).
- [18 — Admin party calendar](18-admin-party-calendar.md). The public party stays the public record. Production can point at it.

## Rules

- `manage-production` is admin only.
- A transfer does not change the show result.
- A blank real amount stays out of the real total.
- The published events file does not gain these fields.

## Tests

`pnpm --filter tropical-nomads-shared test` and `pnpm --filter tropical-nomads-api test`. Door is denied. A second save with the old version fails and leaves the first cost in place.

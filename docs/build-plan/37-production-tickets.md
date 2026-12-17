# 37 — Production tickets

**Status:** done. Named ticket scenarios sit beside the real count.

## Outcome

A scenario is actual or a projection. A lot has a face price, a price with fee, a quantity, and a free flag. Heads and the face-value total are calculated. When the show is linked to a public party, Fill quantities from ticket sales writes the confirmed offer quantities onto the actual scenario. Door cash and guest-list money stay manual lines.

## Depends on

- [33 — Production ledger](33-production-ledger.md).
- [13 — Tickets](13-tickets.md).

## Tests

The shared test fills an Early lot from a sold count keyed by the lot name.

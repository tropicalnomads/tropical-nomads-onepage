# 36 — Production lineup

**Status:** done. Stages, travel, and duplicate show.

## Outcome

A stage has slots with time, artist, genre, and the logistics, kit, and post checks. Travel records who arrives, who leaves, and where they sleep. The night screen holds the airport-to-venue run. Duplicate show copies the budget, the stage names, and the lot names and prices with quantity zero. It does not copy costs, artists, travel, or the run.

## Depends on

- [33 — Production ledger](33-production-ledger.md).

## Tests

The shared test duplicates a show that has an artist, a cost, and a lot, and checks the copy.

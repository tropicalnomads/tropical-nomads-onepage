# 35 — Production tasks

**Status:** done. A show has tasks. A task marked to pay can become one cost line.

## Outcome

Admin adds a task with an owner and a status: open, doing, to pay, or done. Launching a to-pay task writes an outflow in that person's name, links the line, and marks the task done. Removing that line puts the task back to to pay.

## Depends on

- [34 — Production money](34-production-money.md).

## Tests

The API test launches a venue cost from a to-pay task and checks Gui's balance includes it.

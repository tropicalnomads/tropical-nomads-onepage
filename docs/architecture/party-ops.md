# Party production

**Status:** in use. Private records for planning a show. The public catalog does not carry them.

Admin opens a show on the phone and records who paid, what came in, and what is still open. Settlement is calculated from those lines. The spreadsheet summary cells are not stored.

The event Social tab lists this show's posts. Designer does not open this ledger.

Door staff and visitors have no read and no write. The records stay in `data/operational/productions.json`, or in the `production` table when the API is using PostgreSQL. They are not part of the published events file.

## Records

A **production** is one show. `partyId` is optional. A promoted party has none. `version` starts at 1 and increases on every save. A save that sends an older version is refused.

`currency` is `EUR` or `GBP`. Amounts are integer cents. A blank real amount stays out of the real totals. The forecast total uses the forecast amount when it is set, and the real amount when the forecast was left blank.

Wallets on every show are Júlio, Gui, Shiva, and Conta Psy Groove. A show can add another wallet.

| Record | What it holds |
| --- | --- |
| Money line | An outflow (a cost), an inflow (cash in hand), or a transfer between wallets |
| Task | Owner, status `open`, `doing`, `to_pay`, or `done`. Launching a to-pay task adds one outflow and marks the task done |
| Stage and slot | Time, artist, genre, and the logistics, kit, and post checks |
| Travel and run | Who arrives and leaves, where they sleep, and the airport-to-venue run |
| Ticket scenario | `actual` or a named projection. A lot has a face price, a price with fee, a quantity, and a free flag |
| Debrief | A note after the show: positive, negative, proposal, or plain |

## Money

- Show result = inflows − outflows. Transfers are not part of that result.
- A wallet balance = cash they hold + transfers in − costs they paid − transfers out.
- The real column counts only amounts that were entered as real.
- Categories are food, art, audiovisual, decor, lineup, marketing, operations, transport, venue, and accommodation.
- Channels are cash, Eventbrite, SumUp, Revolut, and guest list.
- Online ticket sales can fill the quantities on the actual scenario. They do not replace the close-out lines.

## Who can read

`manage-production` is allowed for admin only. The screens live in `apps/admin`. The public web app does not render the ledger.

## Import

A one-time import reads the Parties overview and a party tab. Lines from the party tab are the close-out. The typed Enviado / Recebido / Balanço block is ignored. Overview rows that have no tab become lines that keep each person's split and make the show result match money in minus money out. Any gap is placed on Conta Psy Groove. Re-import replaces shows whose `source` is `sheet` and leaves shows created in the app.

`mark` keeps the sheet's A / C / S letter until the crew names it.

## Saves

JSON writes are ordered inside one process. Two processes can still pass each other; the version check then refuses the stale save. PostgreSQL updates one row with `where version = the version the phone sent`.

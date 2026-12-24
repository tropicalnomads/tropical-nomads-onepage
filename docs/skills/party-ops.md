# Party production

Tickets 33–38. Admin plans a show from the phone. The year list is `/` on the admin host. A show is `/production/<id>`. Money, tasks, lineup, and ticket lots are the sections along the bottom.

Lançar on Money adds a cost, cash in, or a transfer. The result and who is still short are calculated from those lines. A task set to "to pay" can be turned into one cost. Duplicate show copies the budget, stage names, and lot names, and leaves last month's costs and artists behind.

Bring the 2025–2026 sheet is on the year list. It replaces shows that came from the sheet. Shows created in the app stay. The lines are the close-out. The typed balance block at the top of a party tab is not stored.

Door staff do not open these screens. The records stay out of the public site. Run `pnpm --filter tropical-nomads-api test` after a change to the money rules.

Add expense can read a receipt photo when `XAI_API_KEY` is set. See [receipt-photo.md](receipt-photo.md). The photo only fills the form.

The event workspace has a Social tab. Posting to-dos live on the production task list. Marking a post published ticks the lineup Post checkbox.

The next change must not put a production on the published events file, let door read who is short, or add a transfer into the show result.

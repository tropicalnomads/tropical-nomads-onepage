# Social Media

Admin opens `/social` for the calendar and list. A post brief is `/social/<id>`. An event Social tab is `/admin/events/<id>?part=social`.

Generate a club or festival plan from the lineup. Creating an event writes the campaign shell. Artist posts appear when the lineup is saved. Mark posted is admin only. That closes the post task and ticks the lineup Post checkbox.

Import 2026 history from the Overview Instagram tab. Regeneration never overwrites imported or posted rows.

Run `pnpm --filter tropical-nomads-shared test`, `pnpm --filter tropical-nomads-api test`, and `pnpm --filter tropical-nomads-admin test`.

The next change must not publish posts, let a designer mark posted, or copy last month's posted calendar onto a duplicated show.

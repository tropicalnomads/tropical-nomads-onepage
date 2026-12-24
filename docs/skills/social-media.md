# Social Media

Admin opens `/social` for the calendar and list. A post brief is `/social/<id>`. An event Social tab is `/admin/events/<id>?part=social`.

The event Social tab opens in Calendar view at the next scheduled post (or recent history for past campaigns). List shows the full campaign. Both share search and filters. Campaign settings hold the designer default, shell, lineup sync, extras, and invitations.

Admins can select an active designer account for the campaign default or a post brief. Generated posts use the campaign default, if set; manual posts start unassigned. A post-level assignment or explicit clear survives regeneration. Assignment does not grant event access; invitations do. Imported and published designer labels are retained.

Generate a club or festival plan from the lineup. Creating an event writes the campaign shell. Artist posts appear when the lineup is saved. Event plans do not include TBT; weekly TBT stays on the brand account. Mark posted is admin only. That closes the post task and ticks the lineup Post checkbox.

Import 2026 history from the Overview Instagram tab. Regeneration never overwrites imported or posted rows.

Run `pnpm --filter tropical-nomads-shared test`, `pnpm --filter tropical-nomads-api test`, and `pnpm --filter tropical-nomads-admin test`.

The next change must not publish posts, let a designer mark posted, or copy last month's posted calendar onto a duplicated show.

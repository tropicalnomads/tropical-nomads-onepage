# Social Media

Admin opens `/social` for the calendar and list. A post brief is `/social/<id>`. An event Social tab is `/admin/events/<id>?part=social`.

The event Social tab opens in Calendar view at the next scheduled post (or recent history for past campaigns). List shows the full campaign. Both share search and filters. Campaign settings hold the designer default, shell, lineup sync, extras, and invitations.

Admins can assign FLN, Júlio, Shivaion, Vinius, or Blazin'g as the campaign default or post designer. A roster name without an active admin or designer account stays in the list and is disabled. Generated posts use the campaign default, if set; manual posts start unassigned. A post-level assignment or explicit clear survives regeneration. Assignment does not grant event access; invitations do. Imported and published designer labels are retained. Each post has a format (Post, Story, or Reels) and a medium (Static or Motion). The calendar, list, and brief show both.

Generate a club or festival plan from the lineup. Creating an event writes the campaign shell. Artist posts appear when the lineup is saved. Event plans do not include TBT; weekly TBT stays on the brand account. Mark posted is admin only. Each channel is marked posted with its live link, or skipped. The flyer is posted only after every channel is posted or skipped. That closes the post task and ticks the lineup Post checkbox.

Import 2026 history from the Overview Instagram tab. Regeneration never overwrites imported or posted rows. Generated captions follow the published Instagram style: a headline, a short paragraph, the date and venue block, limited capacity, tickets in bio, and hashtags. On the brief, admins can edit the post title, publication date and time, designer, and caption, including for imported posts. Post settings holds the category, format, medium, timezone, deadlines, brand, and the posting account. The posting account is a dropdown of `@tropicalnomads.events`, `@tropicalnomadsbookings`, and `@psy.groove`. Collab accounts use the same pages as a multi-select. The title is the name of the post; saving it does not change any existing artist association. Designers can edit the caption. Caption rewrite uses Grok 4.3 when `XAI_API_KEY` is set: the user can type an instruction, generate a new caption, then save the brief. The AI controls show the model name even when collapsed.

Each artwork needs a post size and a story size. Motion is an optional MP4. The Publish tab shows the posting account, collab accounts, caption tags, saved caption ready to copy, the art previews, a download for each uploaded format, and one row per channel. Waiting channels have a live link field, Mark as posted, and Skip. Admins can use Undo to return a settled channel to Waiting. If that reopens a completed checklist, it also reopens the posting task and updates the lineup Post checkbox. Undo does not remove a post from the social network.

In Publish → Publication channels, admins can mark each waiting channel as Scheduled without a live URL. They can undo that status, mark it Posted with a live link, or Skip it. This records scheduling done elsewhere; it does not schedule or publish to a network, change the review decision, or finish the posting task. Scheduled channels do not count as done. While a channel is Scheduled, the brief and calendar show Scheduled and the status filter finds it. Once all channels are resolved, Posted takes precedence.

Run `pnpm --filter tropical-nomads-shared test`, `pnpm --filter tropical-nomads-api test`, and `pnpm --filter tropical-nomads-admin test`.

The next change must not publish posts, let a designer mark posted, or copy last month's posted calendar onto a duplicated show.

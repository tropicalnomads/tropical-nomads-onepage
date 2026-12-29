# Social post reminders ticket

In the admin Social post brief, choose **Remind me** on the device that should get the two alerts. This saves an opt-in for the signed-in admin, that browser installation, and that post. It uses the saved date, local time and timezone. Júlio asked for alerts 1 hour and 5 minutes before the post. Nothing publishes to social accounts or sends email.

- Problem: A browser timer cannot notify when the installed app is closed.
- Options: Schedule in the browser, provision a separate AWS scheduler, or run a durable dispatch loop on the existing API.
- Why: The API can deliver Web Push while the app is closed; PostgreSQL keeps opt-ins and delivery attempts through restarts and overlapping API tasks. No separate compute is needed.

Run API and admin tests and type checks, the admin production build, and the Frankfurt template tests. Run `apps/api/test/social-reminders.test.ts` with the disposable PostgreSQL recipe in [Admin Web Push](admin-web-push.md); use only its synthetic provider. Do not send live notifications from QA.

## Acceptance criteria

- An admin can enable and disable an individual post and clear every reminder for the current device. Other devices, admins, designers and signed-out guests cannot change that preference.
- Visiting the post or opening it in regular iPhone Safari never prompts. An installed Home Screen web app starts the permission flow from the button. In supported EN/PT UI, denied permission, install requirements, near-term schedules and failed saves are actionable.
- The 60- and 5-minute cutoffs use the saved IANA timezone, including DST and date rollover. An elapsed cutoff does not get backfilled. Date, time or timezone edits recompute pending reminders; unrelated edits preserve them. Publishing, skipping, deleting or opting out suppresses unsent reminders.
- Concurrent/restarted sweeps send each eligible delivery once under normal operation. Bounded provider retries, expiry and stale subscription removal are covered without live sends. Notification text is generic; taps resolve to the post only for its intended admin.
- Missing AWS binding or schema keeps the feature dormant. An ordinary dev deploy does not apply the migration, provision resources, or enable push. A real iPhone delivery check is separate from local QA and requires approval.

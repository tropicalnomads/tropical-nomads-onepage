# Designer desk

Admin invites a designer on the event Social tab. The register link is `/account/register?invite=<token>`. A `user` becomes `designer`. An `admin` stays admin. A `door` account is refused until admin confirms.

The designer home is `/social`. They see assigned events only, download the brief and press kit, and upload art. They cannot open money, bookings, shop, guest lists, or another event.

Run `pnpm --filter tropical-nomads-api test` and `pnpm --filter tropical-nomads-admin test`.

The next change must not give a designer production money, door scan, or an unassigned event.

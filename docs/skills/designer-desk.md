# Designer desk

Admin invites a designer on the event Social tab. The register link is `/account/register?invite=<token>`. A `user` becomes `designer`. An `admin` stays admin. A `door` account is refused until admin confirms.

The designer home is `/social`. They see assigned events only, download the brief and press kit, and upload art. They cannot open money, bookings, shop, guest lists, or another event.

The post keeps Description and Artwork in one tabbed card. Admins can edit the title, party, type, format, schedule, designer, posting account, and description. Post settings opens by default. The posting account is chosen from the Tropical Nomads, Bookings, and Psy Groove Instagram pages. Collab accounts use the same pages as a multi-select. The designer list is FLN, Júlio, Shivaion, Vinius, and Blazin'g; names without an account stay disabled. Designers can edit the description. The artist’s press kit is under Description. Admins and designers can regenerate the description with Grok 4.3, then save. The description AI panel shows the model name. Artwork has separate uploads for post size and story size, plus an optional motion MP4. Choosing a file shows the preview immediately and uploads it. The art version list shows a preview of each version. Admins also get Review and Publish; designers can view the Publish tab only once a live link exists, without publishing controls. Publish shows the posting account, collab accounts, description tags, the final description, the art, a download for each format, and each channel’s posted or skipped state. Export post downloads a zip with the post markdown, JSON, and artwork. Admins can also export the whole party from the event Social tab.

Review shows the current feed, story, and motion versions alongside the saved description. Requesting changes adds an entry to the designer's feedback thread with the reviewer's name and timestamp. Only the author can edit or delete their entry; doing so does not change the review status. Feedback stays visible through revisions and approval; older notes without an author remain visible as read-only. Admins approve the exact versions shown once both required sizes are available. Posted briefs cannot receive a new review decision.

Run `pnpm --filter tropical-nomads-api test` and `pnpm --filter tropical-nomads-admin test`.

The next change must not give a designer production money, door scan, or an unassigned event.

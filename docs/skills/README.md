# Skills

This folder holds short procedures for people working on Tropical Nomads.

- [ticket-delivery.md](ticket-delivery.md) — how an accepted build-plan ticket is delivered. The order is product manager, technical lead, developer, then QA. The developer writes implementation notes before QA. QA tests the acceptance criteria, including unit tests when they can cover the change. The owner reviews after QA. Planning docs do not start this sequence.
- [implementation-notes.md](implementation-notes.md) — what the developer writes after a ticket is implemented and before QA: one short skill for the ticket, and one skill per new tool or feature.
- [identify-stack.md](identify-stack.md) — ticket 1. Where the stack decision lives, and what the next ticket must not break.
- [repository-shape.md](repository-shape.md) — ticket 2. Where the packages live, and what the next ticket must not break.
- [deployment-change.md](deployment-change.md) — ticket 3. www publishes only the one-pager.
- [shared-client.md](shared-client.md) — ticket 4. The versioned shared package.
- [types-and-schemas.md](types-and-schemas.md) — ticket 28. Record schemas and lookups in the shared package.
- [web-app.md](web-app.md) — the web shell in `apps/web`. A phone uses it in the browser. It is not deployed.
- [languages.md](languages.md) — ticket 20. English and Portuguese in the web shell.
- [api-reads.md](api-reads.md) — ticket 06. The local API reads the published JSON. It has no public host.
- [shared-catalog.md](shared-catalog.md) — ticket 07. Every published party and artist. No agenda and no draft filter.
- [security-baseline.md](security-baseline.md) — ticket 09. The access list is admin, door, and user.
- [private-operational-data.md](private-operational-data.md) — ticket 11. Empty private JSON outside `public/`. The cross-process lock waits.
- [upcoming-events.md](upcoming-events.md) — ticket 08. The public upcoming list in the web app. Ticket links leave the app.
- [accounts-and-profile.md](accounts-and-profile.md) — ticket 10. Profile rules and sign-in screens. Email sign-in uses the deployed Cognito pool when its ids are set.
- [payment-interfaces.md](payment-interfaces.md) — ticket 12. Pending traces and saved methods. No payment company.
- [tickets.md](tickets.md) — ticket 13. An unpaid euro ticket and a QR code for a published party.
- [qr-code.md](qr-code.md) — the SVG encoder for the ticket payload. Not a payment SDK.
- [check-in.md](check-in.md) — ticket 14. Admin and door check in one published event. One entry. Guest lists.
- [qr-camera.md](qr-camera.md) — the browser camera that reads a ticket QR code.
- [hono.md](hono.md) — the REST library for `apps/api`. Hono on Node, loopback only.
- [nextjs.md](nextjs.md) — Next.js lives in the web shell. The one-pager stays on Vite.
- [turborepo.md](turborepo.md) — how package tasks run. pnpm stays the package manager.
- [aws-sizes.md](aws-sizes.md) — where the AWS sizes live, and what the next ticket must not change.
- [frankfurt-hosts.md](frankfurt-hosts.md) — the Frankfurt host templates, and what the next change must not break.
- [host-status.md](host-status.md) — the local page that reads the Frankfurt host status.
- [cloudformation.md](cloudformation.md) — one template per resource, applied from `infra/frankfurt/deploy.sh`.
- [cognito.md](cognito.md) — the web app user pool. Email sign-in. Google and Apple are not configured.
- [rds-postgresql.md](rds-postgresql.md) — the private `db.t4g.micro` PostgreSQL template.
- [amplify-web.md](amplify-web.md) — the new web app's Amplify app. www stays the one-pager.
- [admin-iphone-pwa.md](admin-iphone-pwa.md) — install the online admin app on iPhone.
- [admin-home-screen-app.md](admin-home-screen-app.md) — admin manifest, icons, and Home Screen checks.
- [admin-workspace-install.md](admin-workspace-install.md) — the mobile install control on the workspace chooser.
- [compact-admin-workspace.md](compact-admin-workspace.md) — one-screen mobile chooser and its viewport checks.
- [admin-mobile-menu.md](admin-mobile-menu.md) — shared mobile workspace header and menu acceptance checks.
- [admin-mobile-event-header.md](admin-mobile-event-header.md) — individual event links in Menu and the simplified phone header.
- [admin-loading-feedback.md](admin-loading-feedback.md) — delayed route and write feedback, with local browser acceptance checks.
- [admin-mobile-event-catalog.md](admin-mobile-event-catalog.md) — mobile catalog layout, states, and route acceptance checks.
- [admin-event-catalog-filters.md](admin-event-catalog-filters.md) — catalog search and view selector.
- [admin-mobile-create-event.md](admin-mobile-create-event.md) — iPhone draft setup and authenticated form checks.
- [admin-mobile-event-date-time.md](admin-mobile-event-date-time.md) — narrow-screen schedule controls and native date/time acceptance checks.
- [ecs-api.md](ecs-api.md) — the private API container on Fargate.
- [party-ops.md](party-ops.md) — how admin plans a show on the phone: money, tasks, lineup, and the sheet import.
- [receipt-photo.md](receipt-photo.md) — photograph a receipt to fill an event expense, then review and save.
- [social-media.md](social-media.md) — calendar, briefs, mark posted, and 2026 history.
- [designer-desk.md](designer-desk.md) — designer invite, assigned events, art upload.
- [press-kit-catalog.md](press-kit-catalog.md) — harvest Drive press kits onto the artist catalog.
- [event-promotion.md](event-promotion.md) — event Instagram pages and listing links.
- [bookings-contacts.md](bookings-contacts.md) — import Goabase parties, fill Instagram and email, and review guessed contacts.

A file belongs here when the procedure is real. Product decisions stay in the [master plan](../master-plan.md). Package, deploy, and data structure stay in [architecture](../architecture/monorepo-and-data.md). The [documentation index](../README.md) says which folder to use. The delivery sequence is [ticket-delivery.md](ticket-delivery.md) and the notes template is [implementation-notes.md](implementation-notes.md). Those two files are the procedures that were on tag `product-plan-v1`.

The kind of note that can land here later, once the steps are true:

- refreshing the published event list, after that workflow is agreed
- publishing the one-pager
- adding a shop product, after the catalog is data rather than a constant in the page

Those are examples of future titles only. They are not procedures, and this folder does not contain them.

Placeholder skills do not belong here.

# Admin loading feedback

The admin streams a neutral skeleton during session and route reads. Use `AdminLink` for internal admin pages and `AdminLoading` inside additional boundaries, such as the intercepted Social editor. Don’t prefetch protected dashboard rows or turn in-memory tabs/filters into requests.

Use the delayed `RequestPending` label or icon for writes; disable duplicate submits immediately, and use the form helpers for Production, Bookings and Social. Preserve input and keep the error next to the initiating control. A transport error can leave the outcome unknown; report that and ask the user to verify before retrying. When the write has succeeded and the view is refreshing, call it a refresh.

Owner decision: Julio asked for loading feedback when admin requests take noticeable time.

`YearHome` keeps its existing navigation and layout; its native links use the streamed route skeleton. Local tabs and filters don't need pending UI. Browser download/export links and handoffs to external providers don't report completion in the admin.

The admin proxy still redirects a missing session cookie with HTTP 307. The cookie alone does not establish a staff role: the server must check the current profile before rendering either the staff shell or an authorized page. Waiting for that lookup before sending any bytes would hide the initial loading state. After a neutral skeleton has streamed, Next.js can return HTTP 200 with a document or RSC redirect instead. Protected pages check the verified role before reading their data; their dynamic HTML and RSC responses are private and non-storable.

## Acceptance criteria

- At 1–2 seconds of latency, the signed-in user sees feedback during the wait for first load, navigation/filtering, and a representative mutation. The shell or local context stays usable. Quick responses don’t flash an indicator; changing routes again settles on the last selection.
- Buttons prevent duplicate writes. Rejected saves keep inputs and show an inline error; successful saves are visible without misreporting a refresh as a new save.
- Check narrow WebKit (including simulated standalone) and desktop in English and Portuguese, reduced motion, and the original signed-out/role gates. Use disposable authenticated fixtures on loopback; never use the live admin for writes.
- Prime the same Events URL as admin in HTML and RSC, then repeat as signed out, account user, door staff and designer. The full denial bodies contain no event data, requests perform no protected data reads, responses carry `no-store`, and browsers reach the correct destination.
- Run `pnpm --filter tropical-nomads-admin lint`, `pnpm --filter tropical-nomads-admin test`, and the opt-in Playwright production checks. Setup and the command are in `apps/admin/test/admin-loading.browser.mjs`.

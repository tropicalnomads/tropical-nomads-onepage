# Admin loading feedback

The admin streams a neutral skeleton during session and route reads. Use `AdminLink` for internal admin pages and `AdminLoading` inside additional boundaries, such as the intercepted Social editor. Don’t prefetch protected dashboard rows or turn in-memory tabs/filters into requests.

Use the delayed `RequestPending` label or icon for writes; disable duplicate submits immediately, and use the form helpers for Production, Bookings and Social. Preserve input and keep the error next to the initiating control. A transport error can leave the outcome unknown; report that and ask the user to verify before retrying. When the write has succeeded and the view is refreshing, call it a refresh.

Owner decision: Julio asked for loading feedback when admin requests take noticeable time.

`YearHome` keeps its existing navigation and layout; its native links use the streamed route skeleton. Local tabs and filters don't need pending UI. Browser download/export links and handoffs to external providers don't report completion in the admin.

## Acceptance criteria

- At 1–2 seconds of latency, the signed-in user sees feedback during the wait for first load, navigation/filtering, and a representative mutation. The shell or local context stays usable. Quick responses don’t flash an indicator; changing routes again settles on the last selection.
- Buttons prevent duplicate writes. Rejected saves keep inputs and show an inline error; successful saves are visible without misreporting a refresh as a new save.
- Check narrow WebKit (including simulated standalone) and desktop in English and Portuguese, reduced motion, and the original signed-out/role gates. Use disposable authenticated fixtures on loopback; never use the live admin for writes.
- Run `pnpm --filter tropical-nomads-admin lint`, `pnpm --filter tropical-nomads-admin test`, and the opt-in Playwright production checks. Setup and the command are in `apps/admin/test/admin-loading.browser.mjs`.

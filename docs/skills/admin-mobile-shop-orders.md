# Mobile admin Shop Orders

Open Orders in the Shop workspace at `/admin/orders`. `apps/web/src/components/AdminOrders.tsx` owns the responsive view: search above the aligned selectors on phones; search and selectors on one row on desktop. Orders remain grouped by payment status. Search and selectors still combine, dashboard links still initialize `type`, `status`, or `id`, and `id` still opens the matching order details.

Problem: long buyer, order, and line data can crowd filters and actions off small screens.
Options: truncate or stack and wrap.
Why: wrapping keeps the complete order information readable without horizontal scrolling.

Run the loopback WebKit check as documented in `apps/admin/test/shop-orders.browser.mjs`.

## Acceptance checks

- At 320 px in English and Portuguese, selectors, order details, Clear filters, and Mark as paid fit without clipping and have at least 44 px touch targets. Keyboard users can select filters and toggle details, and reset returns focus to search.
- Long order identifiers, buyers, places, and items wrap. An empty order list, no filter matches, and an order with no line items remain distinguishable.
- Desktop retains side-by-side filters and right-aligned payment status and amount. Search, order type, payment status, dates, currency, quantity, and dashboard deep links retain their behavior.
- Keep order permissions and the manual-payment confirmation, failure, refresh, and stock behavior unchanged. Do not change the Shop dashboard, catalog, editor, or shared admin shell.

# Mobile admin Shop dashboard and catalog

Open the Shop workspace at `/admin/shops/dashboard` or its Products section at `/admin/shops`. `ShopDashboard` owns the metrics, recent orders, and stock alerts. The Shop branch of `AdminFrame` / `AdminHub` and the shared `AdminShopOrders` component render the catalog and its filters. New and Edit still open the existing product editor.

On phones, read the dashboard metrics in two columns and tap a metric or row to open its existing destination. The catalog stacks native search and stock/visibility controls and shows all five size counts per card. Search matches names and IDs without accents; filters keep incoming product order, including hidden products under their matching stock filter.

Problem: long names, labels, and amounts competed for the same narrow columns.
Options: truncate values or give them room to wrap and place controls on their own rows on mobile.
Why: operators can read the complete data and use the same destinations without horizontal scrolling.

Run the Admin build and loopback WebKit suite as documented in `apps/admin/test/admin-shop.browser.mjs`. It covers EN/PT at 320px and 1440px with QA's long buyer and product names and per-size stock, plus missing photos, touch targets, filters and reset, loading and retry, empty states, and existing access rules. Keep the order and stock calculations unchanged; the catalog must not expose product data to unauthorized staff or change the public Shop, the shared Admin shell, or product forms.

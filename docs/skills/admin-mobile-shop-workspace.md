# Mobile admin Shop workspace

The owner asked for the Shop dashboard, Products, Orders, and new/edit product screens to work at 320px in English and Portuguese while preserving desktop workflows. The workspace is mounted by `apps/admin`; see the dashboard/catalog, Orders, and product editor notes in this directory for their component boundaries.

Run the production Admin build and integrated WebKit suite as documented in `apps/admin/test/shop-workspace.browser.mjs`. It uses synthetic sessions and an in-memory API on loopback; product and order mutations never reach deployed services.

Acceptance: navigation and dashboard deep links reach the correct filtered screens, long content and dialogs fit at 320px, and desktop retains the Shop sidebar. Product changes require confirmation and can be retried after failure. Manual payment must either complete with one stock deduction or leave the order and stock unchanged. Keep Admin access rules, public Shop behavior, and unrelated workspaces unchanged.

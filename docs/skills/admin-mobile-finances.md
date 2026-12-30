# Mobile admin Finances

Julio asked for the Events workspace’s Finances area to work better on phones. Open `/finances` for Overview, Events, Cities, and Costs by category. `FinanceHome.tsx` owns their presentation, including chart event selection, city-to-Events filtering, and expandable category-to-event amounts. The event cost links still open the existing Costs tabs in the native or spreadsheet event workspace; these are regression destinations, not additional finance report pages.

On phones, Year and Which events share a row, report links form a two-by-two grid, and the Events view uses a native City picker. While a picker reloads the report, the other pickers, report links, and drilldowns wait so they don't use stale filters. Desktop keeps the existing filters and event columns. Finance queries still use `financeHref`: year resets the city, scope preserves it, and filtering for one city still shows the year-wide running total. EUR and GBP stay separate. Do not recalculate balances in the UI or abbreviate the exact amounts.

Run the production build and synthetic authenticated EN/PT WebKit suite as documented in `apps/admin/test/finances.browser.mjs`. Set `FINANCE_SCREENSHOT` for the synthetic mobile Events screenshot.

## Acceptance checks

- At 320–390 px in EN and PT, the finance title, filters, tabs, and first results fit without page overflow. Key controls have 44 px targets and visible keyboard focus. Desktop report links and amount columns remain usable.
- Overview retains the year result, margin, counts, average, extremes, and exact chart selection values. Events keeps all four monetary columns, ticket figures, and held/upcoming treatment. City cards retain their totals and link to the filtered Events list. Costs lists the total, category share, and highest expense, with expandable per-event amounts.
- Test large signed EUR/GBP amounts, unbroken titles, multiple cities and all cost categories, no results/no costs, and slow loading. Test existing query links, browser history, permissions, native and spreadsheet Costs destinations, and the Events navigation shell. Never run this fixture against real financial data.

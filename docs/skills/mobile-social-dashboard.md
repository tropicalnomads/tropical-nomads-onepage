# Mobile Social dashboard

On `/social`, the mobile title makes room for New post, with Calendar/List and Filters together and Tools next to search. Month/Week, Year and Today sit above the previous/next date picker. The post agenda uses ordinary page scrolling. This dashboard layout does not apply to a post brief or an event's Social tab.

Julio asked for a compact, aligned mobile dashboard that puts the board and primary actions first.

## Acceptance criteria

- In EN and PT, the local production build fits the dashboard controls and shows the start of the populated board at 320×568, 375×667 and 390×844 in WebKit. At smaller heights or zoom, content remains scrollable and keyboard focus stays visible.
- Verify Calendar/List, search and filters, Month/Week, previous/next, direct date, Year and Today. Open New post, Tools, and an existing post; verify the detail/upload/share entry points without saving or publishing.
- Verify desktop calendar and designer permissions are unchanged. Run `pnpm --filter tropical-nomads-admin test` and `pnpm --filter tropical-nomads-admin build`.

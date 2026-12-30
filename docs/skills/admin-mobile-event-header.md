# Mobile event selector label

Julio asked to remove only the generic label above the current section in the mobile event selector. `EventWorkspace` keeps that localized label in the accessible name (for example, “Event sections: Lists”) while visually showing only the current section between the existing icon and chevron.

Build the production admin and run the authenticated loopback WebKit suite in `apps/admin/test/event-sections.browser.mjs`.

## Acceptance criteria

- At 320px in English and Portuguese, the selector remains beside the Events overview link, shows the current section, and keeps both icons and its accessible name.
- The same selector still opens the same event sections and returns focus on Escape. Desktop still shows the sidebar and its generic heading.

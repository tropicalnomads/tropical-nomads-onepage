# Create an event on iPhone

Julio asked for a better mobile New event flow. `/events` still opens or reuses a draft and redirects to its Details. The admin workspace and embedded `AdminEventForm` make that draft easier to fill out: compact event context, readable venue choices, native local date and time inputs, a smaller empty flyer panel, and aligned Save draft and Publish actions.

Keep the desktop layout and existing permissions, draft reuse, validation, save status, and publish confirmation. Keep long Portuguese labels and entered content readable without horizontal scrolling.

## Acceptance checks

- From Events overview, a signed-in admin can open a fresh draft or reuse an untouched one; other roles cannot open the editor.
- In portrait iPhone WebKit, both locales keep the form, long venue choices, and actions within the viewport. The desktop editor keeps its sidebar and two-column layout.
- A missing venue or invalid schedule stays local. A valid draft save reports pending and success; publishing still asks for confirmation.

Build the production admin and run the authenticated loopback fixture in `apps/admin/test/create-event.browser.mjs`. It simulates draft creation and saves in memory only.

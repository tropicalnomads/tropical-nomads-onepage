# Install the admin on iPhone

In Safari open `https://admin.tropical-nomads.com/` → Compartilhar → Adicionar à Tela de Início → leave **Abrir como App da Web** enabled if shown → Adicionar. Open **Nomads Admin** and sign in if prompted. Julio asked to use the admin like an iPhone app.

- Problem: Private admin pages, uploads and mutations need a live session and server connection.
- Options: Installable online app; service-worker cache and offline queue.
- Why: Safari supports Home Screen installation without a worker. There is no offline data, cached session or queued mutation to maintain.

The [Home Screen web app skill](admin-home-screen-app.md) covers the metadata and local checks. Admin deploys from `dev` through its existing Amplify app; do not change www, the public web app or Cognito scopes.

## Acceptance criteria

- Anonymous launch at `/` reaches sign-in. Both sign-in and signed-in pages expose the same admin manifest, theme and 180 px Apple icon; the manifest and PNGs load anonymously over HTTPS. The manifest uses a stable admin ID, root start URL and scope, and `standalone`.
- In mobile WebKit, the PT/EN sign-in help stays collapsed until opened and is hidden in standalone. Workspace navigation, modal close and sign-out controls remain usable on narrow screens. Safari insets the viewport; the status bar is not translucent.
- Sign-in, the existing Google authorization and callback, logout and staff authorization keep their behavior. Existing Social upload and share tests pass; never test against a live draft.
- Account and private responses remain uncached, with no service worker, offline write queue, push or storage permission. Distinguish local WebKit checks from actual iPhone installation, provider handoff and share-sheet behavior.

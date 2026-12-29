# Install from the admin workspace chooser

Julio asked for an install button beside the Events, Bookings and Shop choices. `WorkspaceInstall` shows **Install app / Instalar app** above those choices on mobile in-browser sessions only. It opens the native prompt if one is available, otherwise shows the existing iPhone steps or the browser-menu alternative. The chooser still requires an admin session.

Run `pnpm --filter tropical-nomads-admin test` and `pnpm --filter tropical-nomads-admin lint`. Use a disposable admin fixture for browser checks and keep the live admin login protected.

## Acceptance criteria

- At iPhone width in WebKit, the button appears above the workspace choices and toggles the localized Safari steps. No horizontal overflow and no blocking of the existing navigation.
- The button is absent on desktop, in standalone (including `navigator.standalone`), and outside the admin chooser. Sign-in keeps its own guide.
- A browser with `Navigator.install()` or a deferred `beforeinstallprompt` launches its prompt on click, never on page load. Cancellation is safe to retry; an unavailable prompt has manual instructions.
- No auth, role, manifest, or offline behavior changes.

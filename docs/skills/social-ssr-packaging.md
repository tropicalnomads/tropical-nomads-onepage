# Keep the Social server routes deployable on Amplify

The owner reported that opening Social Media still returned an internal server error after legacy-date handling was fixed.

- Problem: The admin production build traced an external `@aws-sdk/client-s3-<hash>` workspace symlink, which the deployed Amplify runtime could not resolve when loading the Social module.
- Options: Recreate the link in hosting, remove the admin’s local API fallback, or bundle the SDK into the admin server output.
- Why: Bundling removes the missing runtime dependency without changing how the admin calls the API, validates artwork, or authorizes requests.

The admin’s `transpilePackages` in `apps/admin/next.config.ts` includes the S3 SDK. The production build runs an output-trace regression check for the Social index, direct detail and intercepted detail. Run `pnpm --filter tropical-nomads-admin build` to verify.

## Acceptance criteria

- The three Social build traces no longer require a generated external S3 alias.
- Authenticated Social index navigation, reload and post details render; Bookings, saved artwork and Share are still available.
- The normal Amplify deployment serves authenticated `GET /social` without the missing-module exception. No live drafts are changed or published during QA.

---
name: admin-dev-login
description: >-
  Sign in to the Tropical Nomads admin as the Dev AI account to check the
  admin site. Use when verifying admin.tropical-nomads.com, the event list,
  flyers, or any admin screen that requires an admin role.
---

# Admin Dev AI login

Use this account to open the admin and look at it. Do not use the owner's Google account.

- Name: Dev AI
- Email: `dev-ai@tropical-nomads.com`
- Role: admin
- Site: https://admin.tropical-nomads.com
- Local site: http://127.0.0.1:3200 when `pnpm start:admin` is running

The password is in the gitignored file `.dev-ai-admin.json` at the tropical-nomads-page root. Read that file when you need to sign in. Do not commit it, do not paste the password into chat, and do not put it in a skill, a test, or a screenshot.

Sign in with email and password on the admin host. A session from www.tropical-nomads.com is not sent to the admin host. After sign-in, an admin lands on the party list. Parties marked external, such as PGP Presents: New Year's ReVolution 2, are promoted for a friend and are not parties Tropical Nomads controls.

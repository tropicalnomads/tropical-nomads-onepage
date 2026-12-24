# Amplify web app

`tropical-nomads-web` is the new web app's Amplify app. It is not the one-pager and the template attaches no production domain. The repository is not connected, because no owner GitHub token was available. The build spec pins Node 24.22.2 and pnpm 12.18.0, installs from the repo root, and runs `pnpm --filter tropical-nomads-web build`.

The dev branch serves `dev.tropical-nomads.com`, `www.tropical-nomads.com`, and the bare domain `tropical-nomads.com`. The bare domain redirects to www. Its `API_BASE_URL` is `https://api.tropical-nomads.com`. The database password is not an Amplify variable. `amplify.yml` still publishes the one-pager from `apps/one-pager/dist`, the web app from `apps/web`, and the admin app from `apps/admin`. Keep www and the apex on this app's dev branch.

`tropical-nomads-admin` is a second Amplify app. Its dev branch serves `admin.tropical-nomads.com` and its callback is `https://admin.tropical-nomads.com/account/callback`. It uses the same API and the same session secret. Receipt photos and caption rewrite read `XAI_API_KEY` from that branch. The key is not in git. Do not attach www or the apex to it.

The public template is `infra/frankfurt/amplify-web-app.yaml`. The admin template is `infra/frankfurt/amplify-admin-app.yaml`.

# Amplify web app

`tropical-nomads-web` is the new web app's Amplify app. It is not the one-pager and the template attaches no production domain. The repository is not connected, because no owner GitHub token was available. The build spec pins Node 24.22.2 and pnpm 12.18.0, installs from the repo root, and runs `pnpm --filter tropical-nomads-web build`.

The dev branch serves `dev.tropical-nomads.com`, `www.tropical-nomads.com`, and the bare domain `tropical-nomads.com`. The bare domain redirects to www. Its `API_BASE_URL` is `https://api.tropical-nomads.com`. The database password is not an Amplify variable. `amplify.yml` still publishes the one-pager from `apps/one-pager/dist` and the web app from `apps/web`. Keep www and the apex on this app's dev branch.

The template is `infra/frankfurt/amplify-web-app.yaml`.

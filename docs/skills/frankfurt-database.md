# Frankfurt database

`tropical-nomads-frankfurt` is the shared PostgreSQL 16 database. The API reads and writes it when `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` are all set. Unit tests and the one-pager keep using JSON and the shop constants. The one-pager does not read PostgreSQL. www is unchanged.

## Migrations and seed

SQL lives in `database/migrations`. `database/migrate.mjs` applies those files in order and records each filename in `schema_migrations`. `database/seed.mjs` reloads the public catalog from `apps/one-pager/public/data` and upserts the two shop products and their size counts from `apps/one-pager/src/lib/shop.ts`. It does not insert a person, a password, a ticket secret, a card number, or a live payment id. Operational tables stay empty.

Both commands run inside the VPC, from a one-off task in the public subnets, with the API security group. The task's public address is outbound only, and port 5432 listens on localhost inside the task:

`node database/migrate.mjs && node database/seed.mjs`

The API image copies `database/` and the public catalog. Do not copy `data/operational`.

## Dev site

`https://api.tropical-nomads.com` is the custom domain on the HTTP API. The task's public address is outbound only. The Amplify `dev` branch has `API_BASE_URL=https://api.tropical-nomads.com`. It does not have `DB_PASSWORD`. `ACCOUNT_SESSION_SECRET` is the Secrets Manager secret `tropical-nomads/api/session`, and the ECS task receives the same secret. Server actions that are only in this working tree are not on the Amplify branch until that code is pushed.

## Local development

`pnpm dev:web` runs the website on `http://127.0.0.1:3100` with `API_BASE_URL=https://api.tropical-nomads.com`. It does not start the API and does not open a database. Cognito lines and `ACCOUNT_SESSION_SECRET` stay in the gitignored `.env`.

For local API changes with hosted data:

1. Install AWS CLI v2 and the Session Manager plugin (`winget install --id Amazon.SessionManagerPlugin --exact` on Windows). Use AWS credentials for `EXPECTED_AWS_ACCOUNT` in the gitignored `.env`. The `tropical-nomads` account administrator can set up its scoped port-forwarding policy with `node database/setup-tunnel-iam.mjs`.
2. Free `127.0.0.1:5432` if local PostgreSQL is running. On this Windows machine, `postgresql-x64-16` can stay stopped with Manual startup. This does not delete the local database.
3. Run `pnpm start:admin`. That command opens the Frankfurt tunnel if it is not already connected, then starts the API on `http://127.0.0.1:3101` and admin on `http://127.0.0.1:3200`. `pnpm dev:admin` does the same. The tunnel starts a one-off Fargate relay if there is no running database bastion. It downloads the public Frankfurt RDS CA to a gitignored file and verifies the certificate against the RDS hostname. It refreshes the database keys in `.env` only after a successful connection.
4. For the local website against that API, run `pnpm --filter tropical-nomads-web dev` in a second terminal. `pnpm db:tunnel` remains available when only the database tunnel is needed. Startup still checks for a verified database connection, so a stopped tunnel or a plain local PostgreSQL listener does not look like a working Frankfurt connection.

Keep `pnpm start:admin` open while using admin. Ctrl+C stops admin, the API, and a tunnel that this command started. The tunnel pings Frankfurt every few minutes so the Session Manager session does not expire from inactivity. A relay also expires after 12 hours; rerun `pnpm start:admin` to reconnect or refresh a rotated password.

To run both frontends, start `pnpm start:admin` first, then `pnpm --filter tropical-nomads-web dev`. Web uses `API_BASE_URL=http://127.0.0.1:3101` from `.env` and shares admin's running API.

There is one shared Frankfurt database. Edits through local admin change the same records as the deployed apps. Starting the tunnel or the apps does not run migrations or seeds. Do not run these commands to initialize local development once `.env` points at Frankfurt.

The API's SQL integration tests are opt-in. To run them, point the gitignored `.env.test.local` at a disposable, migrated PostgreSQL instance on a different local port (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL=false`). The tests do not read the app's `.env`, so they never use its shared Frankfurt settings.

The next change must not set `PubliclyAccessible`, add `0.0.0.0/0` on 5432, turn on Multi-AZ, or commit a password, a connection string, or an account id.

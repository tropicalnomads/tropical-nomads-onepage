import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { databaseSettings } from '../src/database.ts';

/** Some integration tests write orders and reconcile stock across the whole database. */
export function loadTestEnvironment(): void {
  const file = new URL('../../../.env.test.local', import.meta.url);
  const env = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
  const settings = databaseSettings(env);
  if (existsSync(file) && (
    !settings || !['127.0.0.1', 'localhost', '::1'].includes(settings.host) || env.DB_SSL !== 'false' || env.DB_TLS_SERVERNAME
  )) {
    throw new Error('.env.test.local must configure a disposable local PostgreSQL database without the Frankfurt tunnel');
  }
  for (const key of ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'DB_SSL', 'DB_TLS_SERVERNAME', 'ASSETS_BUCKET']) {
    if (env[key] !== undefined) {
      process.env[key] = env[key];
    } else {
      delete process.env[key];
    }
  }
  process.env.ACCOUNT_SESSION_SECRET = 'local-api-tests-only-xxxxxxxxxxxxxxxx';
}

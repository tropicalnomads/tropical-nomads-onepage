import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDatabaseTunnel, databaseReachable, databaseSettings, databaseSsl } from './database.ts';
import { apiHostname, listen } from './server.ts';
import { startSocialReminders } from './social-reminder-worker.ts';

const localEnv = resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env');
if (existsSync(localEnv)) {
  process.loadEnvFile(localEnv);
}

function databaseCheckEnabled(value: string | undefined): boolean {
  if (value === undefined || value === '' || value === 'false') {
    return false;
  }
  if (value === 'true') {
    return true;
  }
  throw new Error('DB_STARTUP_CHECK must be true or false');
}

try {
  databaseSsl();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

const port = Number(process.env.API_PORT ?? 8787);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  process.stderr.write('API_PORT must be a port number\n');
  process.exit(1);
}

const hostname = apiHostname();
const checkDatabase = databaseCheckEnabled(process.env.DB_STARTUP_CHECK);
const database = checkDatabase ? databaseSettings() : undefined;
if (checkDatabase && database === undefined) {
  throw new Error('DB_STARTUP_CHECK requires complete database settings');
}
const tunnelConnected = await checkDatabaseTunnel();
const server = await listen(port, hostname);
const stopReminders = startSocialReminders();
let stopping = false;
let shutdownTimer: NodeJS.Timeout | undefined;

function shutdown(signal: NodeJS.Signals): void {
  if (stopping) {
    return;
  }
  stopping = true;
  stopReminders();
  process.stdout.write(`API stopping (${signal})\n`);
  shutdownTimer = setTimeout(() => {
    process.stderr.write('API shutdown timed out\n');
    process.exit(1);
  }, 5000);
  shutdownTimer.unref();
  server.close();
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
server.on('close', () => {
  if (shutdownTimer !== undefined) {
    clearTimeout(shutdownTimer);
  }
  process.removeListener('SIGINT', shutdown);
  process.removeListener('SIGTERM', shutdown);
  process.stdout.write('API stopped\n');
});
process.stdout.write(`API listening on ${hostname}:${port}\n`);

if (tunnelConnected || (database !== undefined && await databaseReachable(database))) {
  process.stdout.write('database connected\n');
}

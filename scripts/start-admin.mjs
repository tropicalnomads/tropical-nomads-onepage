import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import fkill from 'fkill';
import { checkDatabaseTunnel } from '../apps/api/src/database.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(repoRoot, '.env');
const tunnelWaitMs = 180_000;
const turboBin = resolve(repoRoot, 'node_modules/turbo/bin/turbo');

let stopping = false;
let ownedTunnel;
let apps;
let reconnecting = false;

function log(message) {
  process.stdout.write(`[admin] ${message}\n`);
}

function reloadEnv() {
  if (!existsSync(envPath)) {
    return;
  }
  const parsed = parseEnv(readFileSync(envPath, 'utf8'));
  for (const [key, value] of Object.entries(parsed)) {
    process.env[key] = value;
  }
}

async function databaseReady() {
  reloadEnv();
  try {
    return await checkDatabaseTunnel();
  } catch {
    return false;
  }
}

function spawnLogged(command, args, extraEnv = {}) {
  return spawn(command, args, {
    cwd: repoRoot,
    env: { ...process.env, ...extraEnv },
    stdio: 'inherit',
    windowsHide: true,
  });
}

async function stopTree(child, label) {
  if (!child?.pid) {
    return;
  }
  try {
    await fkill(child.pid, { force: true, tree: true, waitForExit: 5000 });
  } catch (error) {
    if (child.exitCode === null) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`[admin] could not stop ${label}: ${message}\n`);
    }
  }
}

function watchTunnelOutput(tunnel) {
  let output = '';
  const onChunk = (chunk, stream) => {
    stream.write(chunk);
    output += String(chunk);
  };
  tunnel.stdout.on('data', (chunk) => onChunk(chunk, process.stdout));
  tunnel.stderr.on('data', (chunk) => onChunk(chunk, process.stderr));
  return () => output.includes('Frankfurt database verified');
}

async function waitForDatabase(tunnel, isVerified) {
  const deadline = Date.now() + tunnelWaitMs;
  while (Date.now() < deadline) {
    if (isVerified() && (await databaseReady())) {
      return;
    }
    if (tunnel.exitCode !== null) {
      throw new Error('The Frankfurt tunnel stopped before the database was ready');
    }
    await delay(1000);
  }
  throw new Error('Frankfurt database did not become ready. Check AWS credentials and pnpm db:tunnel.');
}

function watchOwnedTunnel(tunnel) {
  tunnel.on('close', () => {
    if (stopping || ownedTunnel !== tunnel) {
      return;
    }
    void reconnectTunnel();
  });
}

async function startOwnedTunnel() {
  log('opening the Frankfurt database tunnel');
  const tunnel = spawn(process.execPath, ['database/tunnel.mjs'], {
    cwd: repoRoot,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  ownedTunnel = tunnel;
  const isVerified = watchTunnelOutput(tunnel);
  await waitForDatabase(tunnel, isVerified);
  watchOwnedTunnel(tunnel);
}

async function reconnectTunnel() {
  if (stopping || reconnecting) {
    return;
  }
  reconnecting = true;
  try {
    log('Frankfurt tunnel closed, reconnecting');
    await startOwnedTunnel();
    log('Frankfurt database reconnected');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[admin] ${message}\n`);
    await shutdown(1);
  } finally {
    reconnecting = false;
  }
}

async function ensureTunnel() {
  if (await databaseReady()) {
    log('Frankfurt database already connected');
    return;
  }
  await startOwnedTunnel();
  log('Frankfurt database verified');
}

function runPreflight() {
  return new Promise((resolve, reject) => {
    const child = spawnLogged(process.execPath, ['scripts/dev-preflight.mjs', '--check-db']);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error('Admin preflight failed'));
    });
  });
}

async function shutdown(code = 0) {
  if (stopping) {
    return;
  }
  stopping = true;
  await stopTree(apps, 'admin and API');
  await stopTree(ownedTunnel, 'Frankfurt tunnel');
  process.exit(code);
}

async function main() {
  reloadEnv();
  await ensureTunnel();
  await runPreflight();
  log('starting API on http://127.0.0.1:3101 and admin on http://127.0.0.1:3200');
  apps = spawnLogged(
    process.execPath,
    [turboBin, 'run', 'dev', '--filter=tropical-nomads-admin', '--filter=tropical-nomads-api'],
    { API_BASE_URL: 'http://127.0.0.1:3101' },
  );
  const code = await new Promise((resolve) => {
    apps.on('close', (exitCode) => resolve(exitCode ?? 1));
  });
  await shutdown(code);
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    void shutdown(0);
  });
}

main().catch(async (error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[admin] ${message}\n`);
  await shutdown(1);
});

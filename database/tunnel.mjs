import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { delimiter, join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { createSecureContext } from 'node:tls';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { databaseReachable, databaseSettings } from '../apps/api/src/database.ts';
import { localRdsCaPath } from './rds-ca.mjs';

const region = 'eu-central-1';
const cluster = 'tropical-nomads';
const loopback = '127.0.0.1';
const localPort = 5432;
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
const shutdown = new AbortController();
const awsOptions = ['--region', region, '--no-cli-pager'];

// Keep the relay private even within the task. The image's /events health check
// also runs on loopback. The deadline covers laptop crashes and lost sessions.
const relay = `
import http from 'node:http';
import net from 'node:net';
http.createServer((request, response) => {
  response.writeHead(request.url === '/events' ? 200 : 404).end();
}).listen(8787, '127.0.0.1');
net.createServer((client) => {
  const upstream = net.connect(Number(process.env.DB_PORT), process.env.DB_HOST);
  client.on('close', () => upstream.destroy()).on('error', () => upstream.destroy());
  upstream.on('close', () => client.destroy()).on('error', () => client.destroy());
  client.pipe(upstream).pipe(client);
}).listen(5432, '127.0.0.1');
setTimeout(() => process.exit(0), 12 * 60 * 60 * 1000).unref();
`;

function aws(...args) {
  const result = spawnSync('aws', [...awsOptions, ...args, '--output', 'json'], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(result.stderr?.trim() || result.error?.message || 'AWS CLI failed');
  }
  return result.stdout.trim() ? JSON.parse(result.stdout) : undefined;
}

function checkPlugin() {
  if (process.platform === 'win32') {
    const installed = [process.env.ProgramFiles, process.env.LOCALAPPDATA]
      .filter(Boolean)
      .map((root) => join(root, 'Amazon', 'SessionManagerPlugin', 'bin'))
      .filter((directory) => existsSync(join(directory, 'session-manager-plugin.exe')));
    process.env.PATH = [...installed, process.env.PATH].join(delimiter);
  }
  if (spawnSync('session-manager-plugin', ['--version'], { stdio: 'ignore' }).status !== 0) {
    throw new Error('Install the AWS Session Manager plugin (on Windows: winget install --id Amazon.SessionManagerPlugin --exact)');
  }
}

async function checkPort() {
  const server = createServer().listen({ host: loopback, port: localPort, exclusive: true });
  try {
    await once(server, 'listening');
  } catch (error) {
    if (error.code === 'EADDRINUSE') {
      throw new Error(`${loopback}:${localPort} is already in use. Close the other tunnel or stop local PostgreSQL.`);
    }
    throw error;
  }
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

function atomicWrite(path, contents) {
  const temporary = `${path}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, contents, { flag: 'wx', mode: 0o600 });
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

async function ensureCa() {
  if (!existsSync(localRdsCaPath)) {
    const response = await fetch('https://truststore.pki.rds.amazonaws.com/eu-central-1/eu-central-1-bundle.pem', {
      signal: AbortSignal.any([shutdown.signal, AbortSignal.timeout(15000)]),
    });
    if (!response.ok) {
      throw new Error(`Could not download the Frankfurt RDS CA bundle (HTTP ${response.status})`);
    }
    const ca = await response.text();
    if (!ca.includes('-----BEGIN CERTIFICATE-----')) {
      throw new Error('AWS did not return an RDS CA bundle');
    }
    createSecureContext({ ca });
    atomicWrite(localRdsCaPath, ca);
  }
}

function envLine(key, value) {
  const options = [value, `"${value}"`, `'${value}'`, `\`${value}\``];
  for (const option of options) {
    const line = `${key}=${option}`;
    if (!/[\r\n]/.test(option) && parseEnv(line)[key] === value) {
      return line;
    }
  }
  throw new Error(`Could not safely store ${key} in .env`);
}

function saveSettings(settings) {
  const original = readFileSync(envFile, 'utf8');
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  const remaining = new Map(Object.entries(settings));
  const kept = original.trimEnd().split(/\r?\n/).flatMap((line) => {
    const key = /^\s*(?:export\s+)?([A-Z_]+)\s*=/.exec(line)?.[1];
    if (!Object.hasOwn(settings, key)) {
      return [line];
    }
    return remaining.delete(key) ? [envLine(key, settings[key])] : [];
  });
  atomicWrite(envFile, [...kept, ...Array.from(remaining, ([key, value]) => envLine(key, value)), ''].join(eol));
}

async function openSession(target, document, parameters, env) {
  const database = databaseSettings(env);
  if (!database) {
    throw new Error('The Frankfurt database secret is missing a username or password');
  }
  let sessionId;
  let sessionReady;
  const ready = new Promise((resolve) => { sessionReady = resolve; });
  const child = spawn('aws', [...awsOptions, 'ssm', 'start-session', '--target', target,
    '--document-name', document, '--parameters', parameters], { stdio: ['inherit', 'pipe', 'inherit'] });
  const closed = once(child, 'close');
  const output = createInterface({ input: child.stdout });
  output.on('line', (line) => {
    sessionId ??= /Starting session with SessionId:\s*(\S+)/.exec(line)?.[1];
    if (line.includes('Waiting for connections')) {
      sessionReady();
    }
    process.stdout.write(`${line}\n`);
  });
  const stop = () => {
    // On Windows, killing aws.exe alone does not stop its plugin child.
    if (sessionId) {
      try {
        aws('ssm', 'terminate-session', '--session-id', sessionId);
      } catch {
        process.stderr.write('Could not terminate the SSM session explicitly\n');
      }
      sessionId = undefined;
    }
    if (child.exitCode === null) {
      child.kill();
    }
  };
  shutdown.signal.addEventListener('abort', stop, { once: true });
  const startupTimer = setTimeout(stop, 25000);
  try {
    const connected = await Promise.race([ready.then(() => true), closed.then(() => false)]);
    clearTimeout(startupTimer);
    shutdown.signal.throwIfAborted();
    if (!connected || !(await databaseReachable(database, env))) {
      throw new Error('Could not verify PostgreSQL over the SSM tunnel with RDS TLS. Local settings were not changed.');
    }
    shutdown.signal.throwIfAborted();
    if (child.exitCode !== null) {
      throw new Error('The SSM session closed before it was ready. Local settings were not changed.');
    }
    saveSettings(env);
    process.stdout.write('Frankfurt database verified. Start pnpm start:admin, or pnpm dev in a second terminal.\n');
    const keepalive = setInterval(() => {
      void databaseReachable(database, env);
    }, 4 * 60 * 1000);
    keepalive.unref();
    try {
      const [exitCode] = await closed;
      if (exitCode !== 0 && !shutdown.signal.aborted) {
        throw new Error('The SSM session ended with an error');
      }
    } finally {
      clearInterval(keepalive);
    }
  } finally {
    clearTimeout(startupTimer);
    shutdown.signal.removeEventListener('abort', stop);
    stop();
    output.close();
  }
}

async function tunnelThroughTask(env, port) {
  // CI rolls the service independently of CloudFormation, and ECR expires old images.
  const { services: [service] } = aws('ecs', 'describe-services', '--cluster', cluster, '--services', 'tropical-nomads-api');
  if (!service?.taskDefinition) {
    throw new Error('The Frankfurt API service has no task definition for the tunnel relay');
  }
  const network = aws('cloudformation', 'describe-stacks', '--stack-name', 'tn-frankfurt-vpc').Stacks[0].Outputs;
  const security = aws('cloudformation', 'describe-stacks', '--stack-name', 'tn-frankfurt-security-groups').Stacks[0].Outputs;
  const get = (outputs, key) => {
    const value = outputs.find((entry) => entry.OutputKey === key)?.OutputValue;
    if (!value) {
      throw new Error(`Missing Frankfurt stack output: ${key}`);
    }
    return value;
  };
  const input = {
    cluster,
    taskDefinition: service.taskDefinition,
    launchType: 'FARGATE',
    enableExecuteCommand: true,
    tags: [{ key: 'TropicalNomadsPurpose', value: 'db-tunnel' }],
    networkConfiguration: {
      awsvpcConfiguration: {
        subnets: [get(network, 'PublicSubnetA'), get(network, 'PublicSubnetB')],
        securityGroups: [get(security, 'ApiSecurityGroupId')],
        assignPublicIp: 'ENABLED',
      },
    },
    overrides: { containerOverrides: [{ name: 'api', command: ['node', '--input-type=module', '-e', relay] }] },
  };
  const result = aws('ecs', 'run-task', '--cli-input-json', JSON.stringify(input));
  const taskArn = result.tasks[0]?.taskArn;
  if (!taskArn) {
    throw new Error(`Could not start the Frankfurt tunnel task: ${result.failures[0]?.reason ?? 'unknown error'}`);
  }
  try {
    process.stdout.write('Waiting for the Frankfurt tunnel task to connect to Session Manager…\n');
    for (let attempt = 0; attempt < 40; attempt++) {
      shutdown.signal.throwIfAborted();
      const task = aws('ecs', 'describe-tasks', '--cluster', cluster, '--tasks', taskArn).tasks[0];
      if (task?.lastStatus === 'STOPPED') {
        throw new Error(`Tunnel task stopped: ${task.stoppedReason ?? 'unknown reason'}`);
      }
      const container = task?.containers.find((entry) => entry.name === 'api');
      const agent = container?.managedAgents?.find((entry) => entry.name === 'ExecuteCommandAgent');
      if (container?.runtimeId && agent?.lastStatus === 'RUNNING') {
        const target = `ecs:${cluster}_${taskArn.split('/').at(-1)}_${container.runtimeId}`;
        await openSession(target, 'AWS-StartPortForwardingSession', `portNumber=${port},localPortNumber=${localPort}`, env);
        return;
      }
      await delay(3000, undefined, { signal: shutdown.signal });
    }
    throw new Error('The Frankfurt tunnel task did not connect to Session Manager');
  } finally {
    aws('ecs', 'stop-task', '--cluster', cluster, '--task', taskArn, '--reason', 'Database tunnel closed');
  }
}

async function main() {
  checkPlugin();
  await checkPort();
  const localEnv = parseEnv(readFileSync(envFile, 'utf8'));
  const expectedAccount = process.env.EXPECTED_AWS_ACCOUNT || localEnv.EXPECTED_AWS_ACCOUNT;
  if (!expectedAccount || aws('sts', 'get-caller-identity').Account !== expectedAccount) {
    throw new Error('Select an AWS profile for EXPECTED_AWS_ACCOUNT before opening the tunnel');
  }
  const { DBInstances: [instance] } = aws('rds', 'describe-db-instances', '--db-instance-identifier', 'tropical-nomads-frankfurt');
  if (instance?.PubliclyAccessible !== false || !instance.Endpoint?.Address || instance.Endpoint.Port !== 5432 || !instance.MasterUserSecret?.SecretArn) {
    throw new Error('The expected private Frankfurt database and its managed secret are not available');
  }
  await ensureCa();
  const { SecretString } = aws('secretsmanager', 'get-secret-value', '--secret-id', instance.MasterUserSecret.SecretArn);
  const { username, password } = JSON.parse(SecretString);
  if (typeof username !== 'string' || typeof password !== 'string') {
    throw new Error('The Frankfurt database secret is missing a username or password');
  }
  const env = {
    DB_HOST: loopback,
    DB_PORT: String(localPort),
    DB_NAME: 'postgres',
    DB_USER: username,
    DB_PASSWORD: password,
    DB_SSL: 'true',
    DB_TLS_SERVERNAME: instance.Endpoint.Address,
    DB_STARTUP_CHECK: 'true',
  };
  shutdown.signal.throwIfAborted();
  const { Reservations } = aws('ec2', 'describe-instances', '--filters',
    'Name=tag:Name,Values=tropical-nomads-db-tunnel', 'Name=instance-state-name,Values=running');
  const bastion = Reservations[0]?.Instances[0]?.InstanceId;
  if (bastion) {
    await openSession(bastion, 'AWS-StartPortForwardingSessionToRemoteHost',
      `host=${instance.Endpoint.Address},portNumber=${instance.Endpoint.Port},localPortNumber=${localPort}`, env);
  } else {
    await tunnelThroughTask(env, instance.Endpoint.Port);
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => shutdown.abort());
}

try {
  await main();
} catch (error) {
  if (error.name !== 'AbortError') {
    process.stderr.write(`[db:tunnel] ${error.message}\n`);
    process.exitCode = 1;
  }
}

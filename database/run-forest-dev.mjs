import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const source = readFileSync(new URL('./update-forest-shankara.mjs', import.meta.url), 'utf8').replace(
  "from './settings.mjs'",
  "from '/app/database/settings.mjs'",
).replace(
  "import pg from 'pg';",
  "import { createRequire } from 'node:module';\nimport { existsSync } from 'node:fs';\nconst pg = createRequire(existsSync('/app/apps/api/package.json') ? '/app/apps/api/package.json' : import.meta.url)('pg');",
);
const script = gzipSync(Buffer.from(source, 'utf8')).toString('base64');
const input = {
  cluster: 'tropical-nomads',
  taskDefinition: 'tropical-nomads-api:32',
  launchType: 'FARGATE',
  networkConfiguration: {
    awsvpcConfiguration: {
      subnets: ['subnet-0351ee7cb4c100021', 'subnet-052f8bf6e5e1aa86d'],
      securityGroups: ['sg-052571ebab1eaea1b'],
      assignPublicIp: 'ENABLED',
    },
  },
  overrides: {
    containerOverrides: [
      {
        name: 'api',
        command: [
          'node',
          '-e',
          "const fs=require('node:fs'); const zlib=require('node:zlib'); const {spawnSync}=require('node:child_process'); fs.writeFileSync('/tmp/update-partner.mjs', zlib.gunzipSync(Buffer.from(process.env.SCRIPT,'base64'))); const run=spawnSync(process.execPath,['/tmp/update-partner.mjs'],{stdio:'inherit',env:process.env}); process.exit(run.status ?? 1);",
        ],
        environment: [{ name: 'SCRIPT', value: script }],
      },
    ],
  },
};
const started = JSON.parse(
  execFileSync('aws', ['ecs', 'run-task', '--region', 'eu-central-1', '--cli-input-json', JSON.stringify(input), '--output', 'json'], {
    encoding: 'utf8',
    maxBuffer: 2_000_000,
  }),
);
const arn = started.tasks?.[0]?.taskArn;
if (!arn) {
  throw new Error(started.failures?.[0]?.reason ?? 'run-task failed');
}
const id = arn.split('/').pop();
process.stdout.write(`task ${id}\n`);
execFileSync('aws', ['ecs', 'wait', 'tasks-stopped', '--region', 'eu-central-1', '--cluster', 'tropical-nomads', '--tasks', arn], { encoding: 'utf8' });
const logs = execFileSync(
  'aws',
  ['logs', 'get-log-events', '--region', 'eu-central-1', '--log-group-name', '/tropical-nomads/api', '--log-stream-name', `api/api/${id}`, '--query', 'events[].message', '--output', 'text'],
  { encoding: 'utf8' },
);
process.stdout.write(`${logs.split('\n').filter((line) => !/password|secret/i.test(line)).slice(-4).join('\n')}\n`);

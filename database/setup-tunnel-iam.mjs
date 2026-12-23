import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual, parseEnv } from 'node:util';

const region = 'eu-central-1';
const user = 'tropical-nomads';
const expectedAccount = process.env.EXPECTED_AWS_ACCOUNT
  || parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8')).EXPECTED_AWS_ACCOUNT;

function aws(...args) {
  const result = spawnSync('aws', ['--region', region, '--no-cli-pager', ...args], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(result.stderr?.trim() || result.error?.message || 'AWS CLI failed');
  }
  return result.stdout;
}

const { Account: account, Arn: arn } = JSON.parse(aws('sts', 'get-caller-identity', '--output', 'json'));
if (!/^\d{12}$/.test(expectedAccount ?? '') || account !== expectedAccount || arn !== `arn:aws:iam::${account}:user/${user}`) {
  throw new Error('Use the tropical-nomads AWS identity in EXPECTED_AWS_ACCOUNT to set up the tunnel');
}

const policy = {
  Version: '2012-10-17',
  Statement: [
    {
      Sid: 'ForwardThroughDisposableEcsTasks',
      Effect: 'Allow',
      Action: 'ssm:StartSession',
      Resource: `arn:aws:ecs:${region}:${account}:task/tropical-nomads/*`,
      Condition: {
        StringEquals: { 'aws:ResourceTag/TropicalNomadsPurpose': 'db-tunnel' },
        BoolIfExists: { 'ssm:SessionDocumentAccessCheck': 'true' },
      },
    },
    {
      Sid: 'ForwardThroughDatabaseBastion',
      Effect: 'Allow',
      Action: 'ssm:StartSession',
      Resource: `arn:aws:ec2:${region}:${account}:instance/*`,
      Condition: {
        StringEquals: { 'ssm:resourceTag/Name': 'tropical-nomads-db-tunnel' },
        BoolIfExists: { 'ssm:SessionDocumentAccessCheck': 'true' },
      },
    },
    {
      Sid: 'UsePortForwardingDocuments',
      Effect: 'Allow',
      Action: 'ssm:StartSession',
      Resource: [
        `arn:aws:ssm:${region}::document/AWS-StartPortForwardingSession`,
        `arn:aws:ssm:${region}::document/AWS-StartPortForwardingSessionToRemoteHost`,
      ],
    },
    {
      Sid: 'ManageOwnSessions',
      Effect: 'Allow',
      Action: ['ssm:TerminateSession', 'ssm:ResumeSession', 'ssmmessages:OpenDataChannel'],
      Resource: `arn:aws:ssm:${region}:${account}:session/\${aws:username}-*`,
    },
  ],
};

const policyName = 'TropicalNomadsDatabaseTunnel';
const policyArn = `arn:aws:iam::${account}:policy/${policyName}`;
try {
  aws('iam', 'create-policy', '--policy-name', policyName, '--policy-document', JSON.stringify(policy));
} catch (error) {
  if (!error.message.includes('EntityAlreadyExists')) {
    throw error;
  }
  const version = aws('iam', 'get-policy', '--policy-arn', policyArn, '--query', 'Policy.DefaultVersionId', '--output', 'text').trim();
  const current = JSON.parse(aws('iam', 'get-policy-version', '--policy-arn', policyArn,
    '--version-id', version, '--query', 'PolicyVersion.Document', '--output', 'json'));
  if (!isDeepStrictEqual(current, policy)) {
    throw new Error(`${policyName} already exists with different permissions; review it before attaching`);
  }
}
aws('iam', 'attach-user-policy', '--user-name', user, '--policy-arn', policyArn);
process.stdout.write('Installed TropicalNomadsDatabaseTunnel IAM policy\n');

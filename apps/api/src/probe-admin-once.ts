import { readFileSync } from 'node:fs';

interface DevAccount {
  email: string;
  password: string;
}

function readDevAccount(): DevAccount {
  const parsed: unknown = JSON.parse(readFileSync(new URL('../../../.dev-ai-admin.json', import.meta.url), 'utf8'));
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('dev account file is not an object');
  }
  const record = parsed as { email?: unknown; password?: unknown };
  if (typeof record.email !== 'string' || typeof record.password !== 'string') {
    throw new Error('dev account file is incomplete');
  }
  return { email: record.email, password: record.password };
}

async function main(): Promise<void> {
  const account = readDevAccount();
  const response = await fetch('https://cognito-idp.eu-central-1.amazonaws.com/', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-amz-json-1.1',
      'x-amz-target': 'AWSCognitoIdentityProviderService.InitiateAuth',
    },
    body: JSON.stringify({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: 'b36b7lqengpiki4l878sdgo0e',
      AuthParameters: {
        USERNAME: account.email,
        PASSWORD: account.password,
      },
    }),
  });
  const body: unknown = await response.json();
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const result = typeof record.AuthenticationResult === 'object' && record.AuthenticationResult !== null
    ? (record.AuthenticationResult as Record<string, unknown>)
    : undefined;
  process.stdout.write(`cognito ${response.status}\n`);
  process.stdout.write(`idToken ${typeof result?.IdToken === 'string'}\n`);
  process.stdout.write(`challenge ${typeof record.ChallengeName === 'string' ? record.ChallengeName : ''}\n`);
  process.stdout.write(`error ${typeof record.__type === 'string' ? record.__type : typeof record.message === 'string' ? record.message : ''}\n`);
}

await main();

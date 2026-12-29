import { readCognitoConfig } from '@web/account/cognito';
import { accountEmail } from '@web/account/review';
import { SignInScreen } from '@web/components/AccountForms';
import { knownAccountNotice } from '@web/i18n/copy';
import { InstallOnIphone } from '../../../src/components/InstallOnIphone';

export const dynamic = 'force-dynamic';

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ notice?: string; email?: string }> }) {
  const params = await searchParams;
  const config = readCognitoConfig();
  return (
    <>
      <SignInScreen
        hosted={config !== undefined}
        google={config?.google ?? false}
        initialNotice={knownAccountNotice(params.notice)}
        initialEmail={accountEmail(params.email) ?? ''}
      />
      <InstallOnIphone />
    </>
  );
}

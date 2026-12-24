import { cookies } from 'next/headers';
import { accountCanScan } from 'tropical-nomads-shared';
import { currentAccounts } from '@web/remote-store';
import { readSessionSub, sessionCookieName } from './account/session';

export type StaffRole = 'admin' | 'door' | 'designer';

export interface Staff {
  role: StaffRole;
  actorId: string;
}

export async function readStaff(): Promise<Staff | 'signed-out' | 'denied'> {
  const jar = await cookies();
  const sub = readSessionSub(jar.get(sessionCookieName)?.value);
  if (!sub) {
    return 'signed-out';
  }
  const profile = (await currentAccounts()).profiles.find((item) => item.sub === sub);
  if (!profile || profile.status !== 'active') {
    return 'denied';
  }
  switch (profile.role) {
    case 'admin':
      return { role: 'admin', actorId: profile.sub };
    case 'door':
      return accountCanScan(profile) ? { role: 'door', actorId: profile.sub } : 'denied';
    case 'designer':
      return { role: 'designer', actorId: profile.sub };
    case 'user':
      return 'denied';
    default: {
      const unexpected: never = profile.role;
      return unexpected;
    }
  }
}

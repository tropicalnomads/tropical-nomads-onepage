'use server';

import { redirect } from 'next/navigation';
import { signOutAction } from '@web/account/actions';
import { clearDeviceReminders } from './social-reminder-actions';

export async function leaveAction(): Promise<void> {
  // An unavailable reminder service must not prevent signing out.
  await clearDeviceReminders().catch(() => undefined);
  await signOutAction();
  redirect('/account/sign-in');
}

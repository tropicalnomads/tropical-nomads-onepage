'use server';

import { redirect } from 'next/navigation';
import { signOutAction } from '@web/account/actions';

export async function leaveAction(): Promise<void> {
  await signOutAction();
  redirect('/account/sign-in');
}

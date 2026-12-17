'use server';

import { revalidatePath } from 'next/cache';
import { adminActor } from '@web/admin/actions';
import { callPrivate } from '@web/remote-store';

export interface DoorInviteResult {
  ok: boolean;
}

export async function inviteDoorAction(partyId: string, email: string): Promise<DoorInviteResult> {
  const actor = await adminActor();
  if (!actor || partyId.trim() === '' || !email.includes('@')) {
    return { ok: false };
  }
  try {
    await callPrivate('invite-door', { caller: actor, email, partyIds: [partyId] });
    revalidatePath(`/admin/events/${partyId}`);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function revokeDoorAction(partyId: string, inviteId: string): Promise<DoorInviteResult> {
  const actor = await adminActor();
  if (!actor || inviteId.trim() === '') {
    return { ok: false };
  }
  try {
    await callPrivate('revoke-door', { caller: actor, inviteId });
    revalidatePath(`/admin/events/${partyId}`);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

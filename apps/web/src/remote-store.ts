import { cookies } from 'next/headers';
import { cache } from 'react';
import type { CheckIn, DoorInvite, GuestList, IssuedTicket, Order, PaymentTrace, Profile } from 'tropical-nomads-shared';
import { loadAccounts, loadProfile, loadPublishedEventIds, type AccountFile } from 'tropical-nomads-api/accounts';
import { loadCheckIns, loadDoorInvites, loadGuestLists } from 'tropical-nomads-api/check-in';
import { loadTraces } from 'tropical-nomads-api/payments';
import { loadIssuedTickets, loadOrders, loadPartyTitles, loadPublishedParties, type TicketParty } from 'tropical-nomads-api/tickets';
import { readSessionSub, sealPayload, sessionCookieName } from './account/session.ts';
import { apiOrigin } from './api-origin.ts';

export interface AccountSnapshot {
  accounts: AccountFile;
  tickets: IssuedTicket[];
  orders: Order[];
  invites: DoorInvite[];
  guestLists: GuestList[];
  checkIns: CheckIn[];
  traces: PaymentTrace[];
  parties: TicketParty[];
  eventIds: string[];
  titles: [string, string][];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function callPrivate<T>(action: string, input: unknown = {}, sessionToken?: string, signal?: AbortSignal): Promise<T> {
  const origin = apiOrigin();
  if (!origin) {
    throw new Error('api is not configured');
  }
  const jar = await cookies();
  const session = sessionToken || jar.get(sessionCookieName)?.value;
  const token = sealPayload({ action, input }, 60);
  const response = await fetch(`${origin}/private`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(session ? { cookie: `${sessionCookieName}=${encodeURIComponent(session)}` } : {}),
    },
    body: JSON.stringify({ token }),
    cache: 'no-store',
    ...(signal ? { signal } : {}),
  });
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(response.status === 413 ? 'payload is too large' : 'request failed');
  }
  if (!response.ok || !isRecord(body) || body.ok !== true) {
    const error = isRecord(body) && typeof body.error === 'string' ? body.error : response.status === 413 ? 'payload is too large' : 'request failed';
    throw new Error(error);
  }
  return body.result as T;
}

export const loadSnapshot = cache(async (): Promise<AccountSnapshot> => {
  if (apiOrigin()) {
    return callPrivate<AccountSnapshot>('snapshot');
  }
  const titles = await loadPartyTitles();
  const [accounts, tickets, orders, invites, guestLists, checkIns, traces, parties, eventIds] = await Promise.all([
    loadAccounts(),
    loadIssuedTickets(),
    loadOrders(),
    loadDoorInvites(),
    loadGuestLists(),
    loadCheckIns(),
    loadTraces(),
    loadPublishedParties(),
    loadPublishedEventIds(),
  ]);
  return { accounts, tickets, orders, invites, guestLists, checkIns, traces, parties, eventIds, titles: [...titles.entries()] };
});

export const currentAccounts = cache(async (): Promise<AccountFile> => {
  if (apiOrigin()) {
    return callPrivate<AccountFile>('accounts');
  }
  return loadAccounts();
});

export const currentProfile = cache(async (): Promise<Profile | undefined> => {
  const jar = await cookies();
  const sub = readSessionSub(jar.get(sessionCookieName)?.value);
  if (!sub) {
    return undefined;
  }
  if (apiOrigin()) {
    const profile = await callPrivate<Profile | null>('session-profile');
    return profile ?? undefined;
  }
  return loadProfile(sub);
});

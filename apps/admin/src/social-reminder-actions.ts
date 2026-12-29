'use server';

import { cookies } from 'next/headers';
import { apiOrigin } from '@web/api-origin';
import { callPrivate } from '@web/remote-store';
import type { ReminderStatus } from 'tropical-nomads-api/social-reminders';
import { readSessionSub, sessionCookieName } from './account/session';

const cookie = 'tn-social-push-device';
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 365 * 24 * 60 * 60 } as const;
const unavailable: ReminderStatus = { publicKey: null, device: false, enabled: false, offsets: [] };

async function request<T>(operation: string, input: Record<string, unknown> = {}, signal?: AbortSignal): Promise<T | null> {
  if (!apiOrigin()) return null;
  const jar = await cookies();
  const sessionToken = jar.get(sessionCookieName)?.value;
  if (!readSessionSub(sessionToken)) return null;
  return callPrivate<T>('social-post-reminder', { ...input, operation, deviceId: jar.get(cookie)?.value }, sessionToken, signal);
}

function validPostId(postId: string): boolean {
  return typeof postId === 'string' && postId.length > 0 && postId.length <= 512;
}

function validEndpoint(endpoint: unknown): endpoint is string {
  return typeof endpoint === 'string' && endpoint.length > 0 && endpoint.length <= 1800;
}

export async function readPostReminder(postId: string, observedEndpoint?: string | null): Promise<ReminderStatus> {
  if (!validPostId(postId) || (observedEndpoint != null && !validEndpoint(observedEndpoint))) return unavailable;
  const result = await request<ReminderStatus & { deviceId?: string }>('status', { postId, observedEndpoint });
  if (!result) return unavailable;
  const { deviceId, ...status } = result;
  if (deviceId) {
    const jar = await cookies();
    if (jar.get(cookie)?.value !== deviceId) jar.set(cookie, deviceId, cookieOptions);
  }
  return status;
}

type EnableError = 'too-late' | 'unsupported' | 'other-account';

export async function enablePostReminder(postId: string, subscription: PushSubscriptionJSON, language: 'en' | 'pt'):
  Promise<ReminderStatus | EnableError | null> {
  const { endpoint, keys } = subscription ?? {};
  const { p256dh, auth } = keys ?? {};
  if (!validPostId(postId) || (language !== 'en' && language !== 'pt') ||
      !validEndpoint(endpoint) ||
      typeof p256dh !== 'string' || p256dh.length !== 87 ||
      typeof auth !== 'string' || auth.length !== 22) return 'unsupported';
  const result = await request<{ id: string; status: ReminderStatus } | EnableError>('enable', {
    postId, subscription: { endpoint, keys: { p256dh, auth } }, language,
  });
  if (result === null || typeof result === 'string') return result;
  (await cookies()).set(cookie, result.id, cookieOptions);
  return result.status;
}

export async function disablePostReminder(postId: string, endpoint?: string): Promise<boolean> {
  return validPostId(postId) && (await request<boolean>('disable', {
    postId, observedEndpoint: validEndpoint(endpoint) ? endpoint : undefined,
  })) === true;
}

export async function clearDeviceReminders(endpoint?: string): Promise<boolean> {
  const jar = await cookies();
  const observedEndpoint = validEndpoint(endpoint) ? endpoint : undefined;
  if (!jar.has(cookie) && !observedEndpoint) return true;
  if (await request<boolean>('clear-device', { observedEndpoint }, AbortSignal.timeout(2500)) !== true) return false;
  jar.delete(cookie);
  return true;
}

export async function resolvePostReminder(deliveryId: string): Promise<string | null> {
  return request<string>('resolve', { deliveryId });
}

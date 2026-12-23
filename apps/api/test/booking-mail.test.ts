import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { writeAccounts } from '../src/accounts.ts';
import { api } from '../src/app.ts';
import {
  bookingMailAddress,
  bookingMailFrom,
  listBookingMail,
  readBookingMailDraft,
  sendBookingMail,
  type BookingMailMessage,
} from '../src/booking-mail.ts';
import { handlePrivate } from '../src/private-api.ts';
import { loadTestEnvironment } from './test-environment.ts';

loadTestEnvironment();

const now = '2026-12-22T12:00:00.000Z';

function profile(sub: string, role: 'admin' | 'door' | 'user', status: 'active' | 'disabled' = 'active') {
  return {
    sub,
    email: `${sub}@example.com`,
    emailVerified: true,
    username: sub.replace(/[^a-z0-9]/g, '').slice(0, 20) || 'member',
    givenName: 'Test',
    familyName: 'Nomad',
    providers: [{ provider: 'cognito' as const, subject: sub }],
    createdAt: now,
    updatedAt: now,
    status,
    role,
  };
}

function rootWithAccounts(): string {
  const root = mkdtempSync(join(tmpdir(), 'tn-booking-mail-'));
  writeAccounts(
    {
      schemaVersion: 1,
      profiles: [
        profile('admin-1', 'admin'),
        profile('door-1', 'door'),
        profile('user-1', 'user'),
        profile('admin-off', 'admin', 'disabled'),
      ],
      billingAddresses: [],
      paymentMethods: [],
    },
    root,
  );
  return root;
}

function draft(overrides: Record<string, unknown> = {}) {
  return {
    to: ['promoter@example.com'],
    cc: [],
    subject: 'Avan7 in Lisbon',
    body: 'Hello,\n\nWe can play on 12 June.',
    ...overrides,
  };
}

function seal(payload: unknown): string | undefined {
  const secret = process.env.ACCOUNT_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    return undefined;
  }
  const body = Buffer.from(JSON.stringify({ v: payload, exp: Math.floor(Date.now() / 1000) + 60 }), 'utf8').toString('base64url');
  const mac = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}

describe('booking mail', () => {
  it('refuses a bad address, header injection, an overridden From, and an oversized body', () => {
    assert.throws(() => readBookingMailDraft(draft({ to: ['not-an-email'] })), /mail was not sent/);
    assert.throws(() => readBookingMailDraft(draft({ subject: 'Hello\nBcc: evil@example.com' })), /mail was not sent/);
    assert.throws(() => readBookingMailDraft(draft({ from: 'attacker@example.com' })), /mail was not sent/);
    assert.throws(() => readBookingMailDraft(draft({ body: 'x'.repeat(8001) })), /mail was not sent/);
  });

  it('lets an active admin send as bookings@ and records the send', async () => {
    const root = rootWithAccounts();
    const messages: BookingMailMessage[] = [];
    await assert.rejects(
      () =>
        sendBookingMail('admin-1', draft({ from: 'attacker@example.com' }), {
          root,
          now,
          deliver: async (message) => {
            messages.push(message);
          },
        }),
      /mail was not sent/,
    );
    const saved = await sendBookingMail('admin-1', draft(), {
      root,
      now,
      deliver: async (message) => {
        messages.push(message);
      },
    });
    assert.equal(saved.status, 'delivered');
    assert.equal(messages[0]?.from, bookingMailFrom);
    assert.equal(messages[0]?.replyTo, bookingMailAddress);
    assert.equal(messages[0]?.from.includes('attacker@example.com'), false);
    const listed = await listBookingMail('admin-1', root);
    assert.equal(listed[0]?.subject, 'Avan7 in Lisbon');
    const stored = readFileSync(join(root, 'booking-mail.json'), 'utf8');
    assert.equal(stored.includes('We can play'), false);
    assert.equal(stored.includes('promoter@example.com'), true);
  });

  it('records party, tour, and artist ids on an offer send', async () => {
    const root = rootWithAccounts();
    const saved = await sendBookingMail('admin-1', draft({ partyId: 'friend-1', tourId: 'tour-1', artistId: 'avan7' }), {
      root,
      now,
      deliver: async () => undefined,
    });
    assert.equal(saved.partyId, 'friend-1');
    assert.equal(saved.tourId, 'tour-1');
    assert.equal(saved.artistId, 'avan7');
    const listed = await listBookingMail('admin-1', root);
    assert.equal(listed[0]?.partyId, 'friend-1');
  });

  it('refuses signed-out, user, door, and disabled admin callers', async () => {
    const root = rootWithAccounts();
    const deliver = async () => undefined;
    await assert.rejects(() => sendBookingMail(undefined, draft(), { root, deliver }), /mail is not allowed/);
    await assert.rejects(() => sendBookingMail('user-1', draft(), { root, deliver }), /mail is not allowed/);
    await assert.rejects(() => sendBookingMail('door-1', draft(), { root, deliver }), /mail is not allowed/);
    await assert.rejects(() => sendBookingMail('admin-off', draft(), { root, deliver }), /mail is not allowed/);
    await assert.rejects(() => listBookingMail('user-1', root), /mail is not allowed/);
  });

  it('refuses an unauthenticated private send', async () => {
    const token = seal({ action: 'send-booking-mail', input: draft() });
    if (!token) {
      return;
    }
    const denied = await handlePrivate({ token }, undefined);
    assert.equal(denied.status, 400);
    assert.equal(denied.body.ok, false);
    const response = await api.request('http://api.local/private', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    assert.equal(response.status, 400);
    const body = (await response.json()) as { ok?: boolean };
    assert.equal(body.ok, false);
  });
});

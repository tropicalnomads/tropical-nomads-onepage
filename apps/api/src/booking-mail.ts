import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decideAccess } from 'tropical-nomads-shared';
import { loadAccounts } from './accounts.ts';
import { usingDatabase } from './database.ts';
import { operationalDirectory } from './operational.ts';
import { insertBookingMailSend, listBookingMailSends } from './sql-store.ts';

export const bookingMailFrom = 'Tropical Nomads Bookings <bookings@tropical-nomads.com>';
export const bookingMailAddress = 'bookings@tropical-nomads.com';

const denied = 'mail is not allowed';
const refused = 'mail was not sent';
const mailbox = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const hourMs = 60 * 60 * 1000;
const sendLimit = 20;
const subjectLimit = 140;
const bodyLimit = 8000;
const recipientLimit = 5;

export type BookingMailStatus = 'delivered' | 'failed';

export interface BookingMailSend {
  id: string;
  actorId: string;
  to: string[];
  cc: string[];
  recipient: string;
  subject: string;
  status: BookingMailStatus;
  at: string;
  partyId?: string;
  tourId?: string;
  artistId?: string;
}

export interface BookingMailDraft {
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  partyId?: string;
  tourId?: string;
  artistId?: string;
}

export interface BookingMailMessage {
  from: string;
  replyTo: string;
  to: string[];
  cc: string[];
  subject: string;
  text: string;
}

export interface BookingMailOptions {
  root?: string;
  now?: string;
  env?: NodeJS.ProcessEnv;
  deliver?: (message: BookingMailMessage) => Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasControl(value: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(value);
}

function mailboxAddress(value: string): string | undefined {
  const address = value.trim().toLowerCase();
  if (address === '' || hasControl(address) || address.includes(' ') || address.includes('<') || address.includes('>')) {
    return undefined;
  }
  if (!mailbox.test(address) || address.length > 254) {
    return undefined;
  }
  return address;
}

function addressList(value: unknown, required: boolean): string[] {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[;,]/) : [];
  const addresses: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') {
      throw new Error(refused);
    }
    if (item.trim() === '') {
      continue;
    }
    const address = mailboxAddress(item);
    if (!address) {
      throw new Error(refused);
    }
    if (!addresses.includes(address)) {
      addresses.push(address);
    }
  }
  if (required && addresses.length === 0) {
    throw new Error(refused);
  }
  if (addresses.length > recipientLimit) {
    throw new Error(refused);
  }
  return addresses;
}

function plainText(value: unknown, limit: number, keepBreaks: boolean): string {
  if (typeof value !== 'string') {
    throw new Error(refused);
  }
  if (value.includes('\0') || value.includes('\r')) {
    throw new Error(refused);
  }
  const text = keepBreaks ? value.replace(/\r\n/g, '\n').trim() : value.trim();
  if (text === '' || text.length > limit) {
    throw new Error(refused);
  }
  if (!keepBreaks && hasControl(text)) {
    throw new Error(refused);
  }
  if (keepBreaks && /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) {
    throw new Error(refused);
  }
  return text;
}

export function readBookingMailDraft(input: unknown): BookingMailDraft {
  if (!isRecord(input)) {
    throw new Error(refused);
  }
  const allowed = new Set(['caller', 'to', 'cc', 'subject', 'body', 'partyId', 'tourId', 'artistId']);
  if (Object.keys(input).some((key) => !allowed.has(key))) {
    throw new Error(refused);
  }
  const partyId = optionalId(input.partyId);
  const tourId = optionalId(input.tourId);
  const artistId = optionalId(input.artistId);
  return {
    to: addressList(input.to, true),
    cc: addressList(input.cc ?? [], false),
    subject: plainText(input.subject, subjectLimit, false),
    body: plainText(input.body, bodyLimit, true),
    ...(partyId ? { partyId } : {}),
    ...(tourId ? { tourId } : {}),
    ...(artistId ? { artistId } : {}),
  };
}

function optionalId(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error(refused);
  }
  const id = value.trim();
  if (id === '') {
    return undefined;
  }
  if (!/^[A-Za-z0-9_-]{1,96}$/.test(id)) {
    throw new Error(refused);
  }
  return id;
}

export async function requireBookingMailAdmin(sessionSub: string | undefined, root?: string): Promise<string> {
  if (!sessionSub || sessionSub.trim() === '') {
    throw new Error(denied);
  }
  const accounts = await loadAccounts(root);
  const profile = accounts.profiles.find((item) => item.sub === sessionSub && item.status === 'active' && item.role === 'admin');
  if (!profile) {
    throw new Error(denied);
  }
  const decision = decideAccess({ action: 'manage-bookings', role: profile.role, actorId: profile.sub });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
  return profile.sub;
}

function mailPath(root: string): string {
  return join(root, 'booking-mail.json');
}

function readMailFile(root: string): BookingMailSend[] {
  const path = mailPath(root);
  if (!existsSync(path)) {
    return [];
  }
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!isRecord(parsed) || parsed.schemaVersion !== 1 || !Array.isArray(parsed.records)) {
    throw new Error('booking mail store is not a file');
  }
  return parsed.records.filter(isSend);
}

function isSend(value: unknown): value is BookingMailSend {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.actorId === 'string' &&
    Array.isArray(value.to) &&
    Array.isArray(value.cc) &&
    typeof value.recipient === 'string' &&
    typeof value.subject === 'string' &&
    (value.status === 'delivered' || value.status === 'failed') &&
    typeof value.at === 'string' &&
    (value.partyId === undefined || typeof value.partyId === 'string') &&
    (value.tourId === undefined || typeof value.tourId === 'string') &&
    (value.artistId === undefined || typeof value.artistId === 'string')
  );
}

function writeMailFile(root: string, records: BookingMailSend[]): void {
  mkdirSync(root, { recursive: true });
  const path = mailPath(root);
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify({ schemaVersion: 1, records }, null, 2)}\n`, 'utf8');
  renameSync(temporary, path);
}

async function loadSends(root?: string): Promise<BookingMailSend[]> {
  if (usingDatabase(root)) {
    return listBookingMailSends();
  }
  return readMailFile(root ?? operationalDirectory());
}

async function saveSend(record: BookingMailSend, root?: string): Promise<void> {
  if (usingDatabase(root)) {
    await insertBookingMailSend(record);
    return;
  }
  const directory = root ?? operationalDirectory();
  const records = readMailFile(directory);
  records.push(record);
  writeMailFile(directory, records);
}

function recentCount(records: readonly BookingMailSend[], actorId: string, now: string): number {
  const start = Date.parse(now) - hourMs;
  return records.filter((record) => record.actorId === actorId && Date.parse(record.at) >= start).length;
}

async function deliverSes(message: BookingMailMessage, region: string): Promise<void> {
  const { SESv2Client, SendEmailCommand } = await import('@aws-sdk/client-sesv2');
  const client = new SESv2Client({ region });
  await client.send(
    new SendEmailCommand({
      FromEmailAddress: message.from,
      ReplyToAddresses: [message.replyTo],
      Destination: {
        ToAddresses: message.to,
        ...(message.cc.length > 0 ? { CcAddresses: message.cc } : {}),
      },
      Content: {
        Simple: {
          Subject: { Data: message.subject, Charset: 'UTF-8' },
          Body: { Text: { Data: message.text, Charset: 'UTF-8' } },
        },
      },
    }),
  );
}

export async function listBookingMail(sessionSub: string | undefined, root?: string): Promise<BookingMailSend[]> {
  await requireBookingMailAdmin(sessionSub, root);
  const records = await loadSends(root);
  return [...records].sort((left, right) => right.at.localeCompare(left.at)).slice(0, 200);
}

export async function sendBookingMail(
  sessionSub: string | undefined,
  input: unknown,
  options: BookingMailOptions = {},
): Promise<BookingMailSend> {
  const actorId = await requireBookingMailAdmin(sessionSub, options.root);
  const draft = readBookingMailDraft(input);
  const now = options.now ?? new Date().toISOString();
  const existing = await loadSends(options.root);
  if (recentCount(existing, actorId, now) >= sendLimit) {
    throw new Error('mail limit reached');
  }
  const env = options.env ?? process.env;
  const region = env.BOOKING_MAIL_REGION?.trim() || 'eu-central-1';
  const message: BookingMailMessage = {
    from: bookingMailFrom,
    replyTo: bookingMailAddress,
    to: draft.to,
    cc: draft.cc,
    subject: draft.subject,
    text: draft.body,
  };
  let status: BookingMailStatus = 'failed';
  try {
    if (options.deliver) {
      await options.deliver(message);
      status = 'delivered';
    } else if ((env.BOOKING_MAIL_FROM?.trim() ?? '') !== '') {
      await deliverSes(message, region);
      status = 'delivered';
    }
  } catch {
    status = 'failed';
  }
  const record: BookingMailSend = {
    id: `mail-${randomBytes(9).toString('hex')}`,
    actorId,
    to: draft.to,
    cc: draft.cc,
    recipient: draft.to[0] ?? '',
    subject: draft.subject,
    status,
    at: now,
    ...(draft.partyId ? { partyId: draft.partyId } : {}),
    ...(draft.tourId ? { tourId: draft.tourId } : {}),
    ...(draft.artistId ? { artistId: draft.artistId } : {}),
  };
  await saveSend(record, options.root);
  if (status !== 'delivered') {
    throw new Error(refused);
  }
  return record;
}

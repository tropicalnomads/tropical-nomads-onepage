import pg from 'pg';
import { databaseSettings, databaseTls, type DatabaseSettings } from './database.ts';

const { Pool } = pg;

type Queryable = {
  query: (text: string, values?: readonly unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
};

let pool: InstanceType<typeof Pool> | undefined;
let writeTail: Promise<void> = Promise.resolve();

/** Serializes account and operational writes so a sale cannot interleave with another. */
export function queueDatabase<T>(work: () => Promise<T>): Promise<T> {
  const run = writeTail.then(work, work);
  writeTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function requireSettings(): DatabaseSettings {
  const settings = databaseSettings();
  if (!settings) {
    throw new Error('database settings are incomplete');
  }
  return settings;
}

function db(): Queryable {
  const settings = requireSettings();
  if (!pool) {
    pool = new Pool({
      host: settings.host,
      port: settings.port,
      user: settings.user,
      password: settings.password,
      database: settings.database,
      ssl: databaseTls(),
      max: 4,
      keepAlive: true,
      idleTimeoutMillis: 10 * 60 * 1000,
      connectionTimeoutMillis: 8000,
      allowExitOnIdle: true,
    });
  }
  return pool;
}

export type StoredQuery = Queryable;

export function runInTransaction<T>(work: (client: StoredQuery) => Promise<T>): Promise<T> {
  return withTransaction(work);
}

async function withTransaction<T>(work: (client: Queryable) => Promise<T>): Promise<T> {
  const client = await (db() as InstanceType<typeof Pool>).connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

function documents(rows: Record<string, unknown>[]): unknown[] {
  return rows.map((row) => row.document);
}

/** Column wins when it is a string array, including an empty list. Null leaves the stored document unchanged. */
export function publishedPartyDocument(document: unknown, headliners: unknown): unknown {
  if (!Array.isArray(headliners) || headliners.some((item) => typeof item !== 'string')) {
    return document;
  }
  if (typeof document !== 'object' || document === null || Array.isArray(document)) {
    return document;
  }
  return { ...document, headliners };
}

export function storedHeadlinersJson(value: unknown): string | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    return null;
  }
  return JSON.stringify(value);
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${label} is not a record`);
  }
  return value as Record<string, unknown>;
}

function text(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' ? value : null;
}

function requiredText(record: Record<string, unknown>, key: string, label: string): string {
  const value = text(record, key);
  if (value === null || value.trim() === '') {
    throw new Error(`${label} is missing ${key}`);
  }
  return value;
}

function requiredNumber(record: Record<string, unknown>, key: string, label: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${label} is missing ${key}`);
  }
  return value;
}

const catalogTables = {
  events: 'party',
  artists: 'artist',
  venues: 'venue',
  partners: 'partner',
  labels: 'label',
  agencies: 'agency',
  socials: 'social_link',
} as const;

export type StoredCatalog = keyof typeof catalogTables;

const catalogKeys = {
  events: 'events',
  artists: 'artists',
  venues: 'venues',
  partners: 'partners',
  labels: 'labels',
  agencies: 'agencies',
} as const;

export async function readStoredCatalog(name: StoredCatalog): Promise<unknown> {
  const table = catalogTables[name];
  if (name === 'socials') {
    return documents((await db().query('select document from social_link order by source_order, id')).rows);
  }
  const isEvent = name === 'events';
  const result = await db().query(
    `select document, null::jsonb as headliners, null::integer as source_order, null::text as id
     from catalog_envelope where name = $1
     union all
     select document, ${isEvent ? 'headliners' : 'null::jsonb'}, source_order, id
     from ${table} ${isEvent ? "where publication = 'published'" : ''}
     order by source_order nulls first, id`,
    [name],
  );
  const [envelope, ...rows] = result.rows;
  const meta = envelope?.document;
  if (envelope?.source_order !== null || typeof meta !== 'object' || meta === null || Array.isArray(meta)) {
    throw new Error('catalog envelope is missing');
  }
  const records = isEvent ? rows.map((row) => publishedPartyDocument(row.document, row.headliners)) : documents(rows);
  return { ...meta, count: records.length, [catalogKeys[name]]: records };
}

export interface StoredAccounts {
  schemaVersion: 1;
  profiles: unknown[];
  billingAddresses: unknown[];
  paymentMethods: unknown[];
}

export async function readStoredAccounts(): Promise<StoredAccounts> {
  const profiles = await db().query('select document from profile order by sub');
  const addresses = await db().query('select document from billing_address order by id');
  const methods = await db().query('select document from payment_method order by id');
  return {
    schemaVersion: 1,
    profiles: documents(profiles.rows),
    billingAddresses: documents(addresses.rows),
    paymentMethods: documents(methods.rows),
  };
}

export async function readStoredProfile(sub: string): Promise<unknown | undefined> {
  const rows = await db().query('select document from profile where sub = $1', [sub]);
  return rows.rows[0]?.document;
}

export async function readStoredActiveDesignerProfiles(): Promise<unknown[]> {
  const result = await db().query("select document from profile where status = 'active' and role in ('admin', 'designer') order by sub");
  return documents(result.rows);
}

export async function readStoredActiveCrewAccounts() {
  const result = await db().query("select sub, email, username from profile where status = 'active' order by sub");
  return result.rows.map(({ sub, email, username }) => ({
    sub: String(sub), email: String(email), username: String(username), status: 'active' as const,
  }));
}

export async function writeStoredAccounts(file: StoredAccounts, existing?: Queryable): Promise<void> {
  const run = async (client: Queryable): Promise<void> => {
    await client.query('delete from payment_method');
    await client.query('delete from profile');
    await client.query('delete from billing_address');
    for (const input of file.billingAddresses) {
      const address = asRecord(input, 'billing address');
      await client.query(
        `insert into billing_address (id, recipient_name, line1, line2, city, region, postal_code, country, document)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
        [
          requiredText(address, 'id', 'billing address'),
          requiredText(address, 'recipientName', 'billing address'),
          requiredText(address, 'line1', 'billing address'),
          text(address, 'line2'),
          requiredText(address, 'city', 'billing address'),
          requiredText(address, 'region', 'billing address'),
          requiredText(address, 'postalCode', 'billing address'),
          requiredText(address, 'country', 'billing address'),
          JSON.stringify(address),
        ],
      );
    }
    for (const input of file.profiles) {
      const profile = asRecord(input, 'profile');
      await client.query(
        `insert into profile (
          sub, email, email_verified, username, given_name, family_name, display_name, avatar_key, phone,
          city, region, postal_code, country, created_at, updated_at, status, role, locale, billing_address_id, document
        ) values (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20::jsonb
        )`,
        [
          requiredText(profile, 'sub', 'profile'),
          requiredText(profile, 'email', 'profile'),
          profile.emailVerified === true,
          requiredText(profile, 'username', 'profile'),
          requiredText(profile, 'givenName', 'profile'),
          requiredText(profile, 'familyName', 'profile'),
          text(profile, 'displayName'),
          text(profile, 'avatarKey'),
          text(profile, 'phone'),
          text(profile, 'city'),
          text(profile, 'region'),
          text(profile, 'postalCode'),
          text(profile, 'country'),
          requiredText(profile, 'createdAt', 'profile'),
          requiredText(profile, 'updatedAt', 'profile'),
          requiredText(profile, 'status', 'profile'),
          requiredText(profile, 'role', 'profile'),
          text(profile, 'locale'),
          text(profile, 'billingAddressId'),
          JSON.stringify(profile),
        ],
      );
      if (!Array.isArray(profile.providers)) {
        throw new Error('profile is missing providers');
      }
      for (const linkInput of profile.providers) {
        const link = asRecord(linkInput, 'provider');
        await client.query('insert into profile_provider (profile_sub, provider, subject) values ($1, $2, $3)', [
          requiredText(profile, 'sub', 'profile'),
          requiredText(link, 'provider', 'provider'),
          requiredText(link, 'subject', 'provider'),
        ]);
      }
    }
    for (const input of file.paymentMethods) {
      const method = asRecord(input, 'payment method');
      await client.query(
        `insert into payment_method (
          id, user_id, type, provider_customer_reference, provider_method_reference, brand, last4,
          expiry_month, expiry_year, billing_address_id, status, document
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
        [
          requiredText(method, 'id', 'payment method'),
          requiredText(method, 'userId', 'payment method'),
          requiredText(method, 'type', 'payment method'),
          requiredText(method, 'providerCustomerReference', 'payment method'),
          requiredText(method, 'providerMethodReference', 'payment method'),
          requiredText(method, 'brand', 'payment method'),
          requiredText(method, 'last4', 'payment method'),
          method.expiryMonth,
          method.expiryYear,
          requiredText(method, 'billingAddressId', 'payment method'),
          requiredText(method, 'status', 'payment method'),
          JSON.stringify(method),
        ],
      );
    }
  };
  if (existing) {
    await run(existing);
    return;
  }
  await withTransaction(run);
}

export interface StoredCollection {
  schemaVersion: 1;
  records: unknown[];
}

const collectionTables = {
  orders: 'customer_order',
  'payment-traces': 'payment_trace',
  'issued-tickets': 'issued_ticket',
  'check-ins': 'check_in',
  'door-invites': 'door_invite',
  'guest-lists': 'guest_list',
  'stock-counts': 'stock_count',
} as const;

export type StoredCollectionName = keyof typeof collectionTables;

export async function readStoredCollection(name: StoredCollectionName): Promise<StoredCollection> {
  if (name === 'stock-counts') {
    const rows = await db().query('select product_id, size, count from stock_count order by product_id, size');
    return {
      schemaVersion: 1,
      records: rows.rows.map((row) => ({ productId: row.product_id, size: row.size, count: Number(row.count) })),
    };
  }
  const table = collectionTables[name];
  const rows = await db().query(`select document from ${table} order by id`);
  return { schemaVersion: 1, records: documents(rows.rows) };
}

async function insertMany(client: Queryable, head: string, casts: readonly string[], rows: readonly unknown[][]): Promise<void> {
  if (rows.length === 0) {
    return;
  }
  const width = casts.length;
  const chunkSize = 100;
  for (let offset = 0; offset < rows.length; offset += chunkSize) {
    const chunk = rows.slice(offset, offset + chunkSize);
    const values: unknown[] = [];
    const tuples = chunk.map((row, rowIndex) => {
      if (row.length !== width) {
        throw new Error('stored row is incomplete');
      }
      values.push(...row);
      const placeholders = casts.map((cast, column) => `$${rowIndex * width + column + 1}${cast}`);
      return `(${placeholders.join(', ')})`;
    });
    await client.query(`${head} values ${tuples.join(', ')}`, values);
  }
}

export async function writeStoredCollection(name: StoredCollectionName, file: StoredCollection, existing?: Queryable): Promise<void> {
  const run = async (client: Queryable): Promise<void> => {
    if (name === 'stock-counts') {
      await client.query('delete from stock_count');
      await insertMany(
        client,
        'insert into stock_count (product_id, size, count)',
        ['', '', ''],
        file.records.map((input) => {
          const row = asRecord(input, 'stock');
          return [requiredText(row, 'productId', 'stock'), requiredText(row, 'size', 'stock'), row.count];
        }),
      );
      return;
    }
    const table = collectionTables[name];
    await client.query(`delete from ${table}`);
    await insertCollectionRows(client, name, file.records);
  };
  if (existing) {
    await run(existing);
    return;
  }
  await withTransaction(run);
}

export async function writeStoredState(state: {
  accounts?: StoredAccounts;
  collections?: Partial<Record<StoredCollectionName, StoredCollection>>;
}): Promise<void> {
  await withTransaction(async (client) => {
    if (state.accounts) {
      await writeStoredAccounts(state.accounts, client);
    }
    const collections = state.collections;
    if (!collections) {
      return;
    }
    const names = Object.keys(collectionTables) as StoredCollectionName[];
    for (const name of names) {
      const file = collections[name];
      if (file) {
        await writeStoredCollection(name, file, client);
      }
    }
  });
}

function collectionInsert(name: Exclude<StoredCollectionName, 'stock-counts'>, input: unknown): { head: string; casts: readonly string[]; values: unknown[] } {
  const record = asRecord(input, name);
  const document = JSON.stringify(record);
  switch (name) {
    case 'orders':
      return {
        head: 'insert into customer_order (id, user_id, purpose, lines, trace_id, created_at, document)',
        casts: ['', '', '', '::jsonb', '', '', '::jsonb'],
        values: [
          requiredText(record, 'id', name),
          requiredText(record, 'userId', name),
          requiredText(record, 'purpose', name),
          JSON.stringify(record.lines ?? []),
          requiredText(record, 'traceId', name),
          requiredText(record, 'createdAt', name),
          document,
        ],
      };
    case 'payment-traces':
      return {
        head: 'insert into payment_trace (id, user_id, amount, currency, purpose, reference, status, document)',
        casts: ['', '', '', '', '', '', '', '::jsonb'],
        values: [
          requiredText(record, 'id', name),
          requiredText(record, 'userId', name),
          record.amount,
          requiredText(record, 'currency', name),
          requiredText(record, 'purpose', name),
          requiredText(record, 'reference', name),
          requiredText(record, 'status', name),
          document,
        ],
      };
    case 'issued-tickets':
      return {
        head: 'insert into issued_ticket (id, party_id, trace_id, buyer_id, secret, secret_box, created_at, valid_for_entry, document)',
        casts: ['', '', '', '', '', '', '', '', '::jsonb'],
        values: [
          requiredText(record, 'id', name),
          requiredText(record, 'partyId', name),
          requiredText(record, 'traceId', name),
          requiredText(record, 'buyerId', name),
          requiredText(record, 'secret', name),
          text(record, 'secretBox'),
          requiredText(record, 'createdAt', name),
          record.validForEntry === true,
          document,
        ],
      };
    case 'check-ins':
      return {
        head: 'insert into check_in (id, ticket_id, guest_id, party_id, at, actor_id, result, reason, document)',
        casts: ['', '', '', '', '', '', '', '', '::jsonb'],
        values: [
          requiredText(record, 'id', name),
          text(record, 'ticketId'),
          text(record, 'guestId'),
          requiredText(record, 'partyId', name),
          requiredText(record, 'at', name),
          requiredText(record, 'actorId', name),
          requiredText(record, 'result', name),
          text(record, 'reason'),
          document,
        ],
      };
    case 'door-invites':
      return {
        head: 'insert into door_invite (id, email, user_id, party_ids, revoked, document)',
        casts: ['', '', '', '', '', '::jsonb'],
        values: [
          requiredText(record, 'id', name),
          requiredText(record, 'email', name),
          text(record, 'userId'),
          Array.isArray(record.partyIds) ? record.partyIds : [],
          record.revoked === true,
          document,
        ],
      };
    case 'guest-lists':
      return {
        head: 'insert into guest_list (id, party_id, name, created_at, guests, amount, channel, locked, capacity, document)',
        casts: ['', '', '', '', '::jsonb', '', '', '', '', '::jsonb'],
        values: [
          requiredText(record, 'id', name),
          requiredText(record, 'partyId', name),
          requiredText(record, 'name', name),
          requiredText(record, 'createdAt', name),
          JSON.stringify(record.guests ?? []),
          requiredNumber(record, 'amount', name),
          requiredText(record, 'channel', name),
          record.locked === true,
          typeof record.capacity === 'number' ? record.capacity : null,
          document,
        ],
      };
    default: {
      const unexpected: never = name;
      throw new Error(unexpected);
    }
  }
}

async function insertCollectionRows(client: Queryable, name: Exclude<StoredCollectionName, 'stock-counts'>, records: readonly unknown[]): Promise<void> {
  if (records.length === 0) {
    return;
  }
  const rows = records.map((input) => collectionInsert(name, input));
  const first = rows[0];
  if (!first) {
    return;
  }
  await insertMany(client, first.head, first.casts, rows.map((row) => row.values));
}

async function insertCollectionRow(client: Queryable, name: Exclude<StoredCollectionName, 'stock-counts'>, input: unknown): Promise<void> {
  await insertCollectionRows(client, name, [input]);
}

export async function insertStoredRecord(client: StoredQuery, name: 'orders' | 'payment-traces', record: unknown): Promise<void> {
  await insertCollectionRow(client, name, record);
}

export function insertEmailSend(record: {
  id: string;
  templateId: string;
  recipient: string;
  language: string;
  purpose: string;
  at: string;
}): Promise<void> {
  return queueDatabase(async () => {
    await db().query(
      `insert into email_send (id, template_id, recipient, language, purpose, at, document)
       values ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [record.id, record.templateId, record.recipient, record.language, record.purpose, record.at, JSON.stringify(record)],
    );
  });
}

export function insertBookingMailSend(record: {
  id: string;
  actorId: string;
  recipient: string;
  subject: string;
  status: string;
  at: string;
}): Promise<void> {
  return queueDatabase(async () => {
    await db().query(
      `insert into booking_mail_send (id, actor_id, recipient, subject, status, at, document)
       values ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [record.id, record.actorId, record.recipient, record.subject, record.status, record.at, JSON.stringify(record)],
    );
  });
}

export async function listBookingMailSends(): Promise<
  {
    id: string;
    actorId: string;
    to: string[];
    cc: string[];
    recipient: string;
    subject: string;
    status: 'delivered' | 'failed';
    at: string;
    partyId?: string;
    tourId?: string;
    artistId?: string;
  }[]
> {
  const result = await db().query('select document from booking_mail_send order by at desc limit 200');
  return result.rows.flatMap((row) => {
    const document = row.document;
    if (typeof document !== 'object' || document === null || Array.isArray(document)) {
      return [];
    }
    const record = document as Record<string, unknown>;
    if (
      typeof record.id !== 'string' ||
      typeof record.actorId !== 'string' ||
      !Array.isArray(record.to) ||
      !Array.isArray(record.cc) ||
      typeof record.recipient !== 'string' ||
      typeof record.subject !== 'string' ||
      (record.status !== 'delivered' && record.status !== 'failed') ||
      typeof record.at !== 'string'
    ) {
      return [];
    }
    return [
      {
        id: record.id,
        actorId: record.actorId,
        to: record.to.filter((item): item is string => typeof item === 'string'),
        cc: record.cc.filter((item): item is string => typeof item === 'string'),
        recipient: record.recipient,
        subject: record.subject,
        status: record.status,
        at: record.at,
        ...(typeof record.partyId === 'string' ? { partyId: record.partyId } : {}),
        ...(typeof record.tourId === 'string' ? { tourId: record.tourId } : {}),
        ...(typeof record.artistId === 'string' ? { artistId: record.artistId } : {}),
      },
    ];
  });
}

export async function closeStoredDatabase(): Promise<void> {
  if (!pool) {
    return;
  }
  const current = pool;
  pool = undefined;
  await current.end();
}

export async function readStoredProducts(): Promise<unknown[]> {
  const products = await db().query('select id, document from product order by id');
  const stock = await db().query('select product_id, size, count from stock_count order by product_id, size');
  return products.rows.map((row) => {
    const document = asRecord(row.document, 'product');
    const sizes = stock.rows
      .filter((item) => item.product_id === row.id)
      .map((item) => ({ code: item.size, count: Number(item.count) }));
    return { ...document, stock: sizes };
  });
}

export async function writeStoredAvatar(key: string, bytes: Uint8Array): Promise<void> {
  await db().query('insert into avatar (key, bytes) values ($1, $2) on conflict (key) do update set bytes = excluded.bytes', [key, Buffer.from(bytes)]);
}

export async function deleteStoredAvatar(key: string): Promise<void> {
  await db().query('delete from avatar where key = $1', [key]);
}

export async function readStoredAvatar(key: string): Promise<Uint8Array | undefined> {
  const rows = await db().query('select bytes from avatar where key = $1', [key]);
  const bytes = rows.rows[0]?.bytes;
  if (!Buffer.isBuffer(bytes)) {
    return undefined;
  }
  return new Uint8Array(bytes);
}

export interface StoredPartyRow {
  origin: string;
  publication: string;
  revisions: unknown;
  offersManaged: boolean;
  document: unknown;
}

export interface StoredPartyWrite {
  origin: string;
  publication: string;
  revisions: unknown;
  offersManaged: boolean;
  event: Record<string, unknown>;
}

export async function readStoredPartyRows(): Promise<StoredPartyRow[]> {
  const rows = await db().query(
    'select origin, publication, revisions, offers_managed, document, headliners from party order by source_order, id',
  );
  return rows.rows.map((row) => ({
    origin: String(row.origin),
    publication: String(row.publication),
    revisions: row.revisions,
    offersManaged: row.offers_managed === true,
    document: publishedPartyDocument(row.document, row.headliners),
  }));
}

function partyText(event: Record<string, unknown>, key: string): string | null {
  const value = event[key];
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function partyJson(value: unknown): string | null {
  return value === undefined ? null : JSON.stringify(value);
}

export async function upsertStoredParty(party: StoredPartyWrite): Promise<void> {
  const event = party.event;
  const id = requiredText(event, 'id', 'party');
  const venue = asRecord(event.venue ?? {}, 'party venue');
  const offers = partyJson(event.offers);
  const document = JSON.stringify(event);
  await withTransaction(async (client) => {
    const order = await client.query('select coalesce(max(source_order), 0) + 1 as next from party');
    const sourceOrder = Number(order.rows[0]?.next ?? 1);
    await client.query(
      `insert into party (
        id, title, type, date_start, date_end, timezone, duration_hours, venue_id, venue, lineup_raw,
        stages, card_artists, headliners, partner_ids, timetable_festival_id, media, description, organizer, images,
        links, source, offers, document, source_order, origin, publication, revisions, offers_managed
      ) values (
        $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10,
        $11::jsonb, $12::jsonb, $13::jsonb, $14, $15, $16::jsonb, $17, $18, $19::jsonb,
        $20::jsonb, $21::jsonb, $22::jsonb, $23::jsonb, $24, $25, $26, $27::jsonb, $28
      )
      on conflict (id) do update set
        title = excluded.title,
        type = excluded.type,
        date_start = excluded.date_start,
        date_end = excluded.date_end,
        timezone = excluded.timezone,
        duration_hours = excluded.duration_hours,
        venue_id = excluded.venue_id,
        venue = excluded.venue,
        lineup_raw = excluded.lineup_raw,
        stages = excluded.stages,
        card_artists = excluded.card_artists,
        headliners = excluded.headliners,
        partner_ids = excluded.partner_ids,
        timetable_festival_id = excluded.timetable_festival_id,
        media = excluded.media,
        description = excluded.description,
        organizer = excluded.organizer,
        images = excluded.images,
        links = excluded.links,
        source = excluded.source,
        offers = excluded.offers,
        document = excluded.document,
        origin = excluded.origin,
        publication = excluded.publication,
        revisions = excluded.revisions,
        offers_managed = excluded.offers_managed`,
      [
        id,
        requiredText(event, 'title', 'party'),
        partyText(event, 'type'),
        requiredText(event, 'dateStart', 'party'),
        partyText(event, 'dateEnd'),
        partyText(event, 'timezone'),
        typeof event.durationHours === 'number' ? event.durationHours : null,
        partyText(venue, 'id'),
        partyJson(event.venue),
        partyText(event, 'lineupRaw'),
        partyJson(event.stages),
        partyJson(event.cardArtists),
        storedHeadlinersJson(event.headliners),
        Array.isArray(event.partnerIds) ? event.partnerIds : [],
        partyText(event, 'timetableFestivalId'),
        partyJson(event.media),
        partyText(event, 'description'),
        partyText(event, 'organizer'),
        partyJson(event.images),
        partyJson(event.links ?? {}),
        partyJson(event.source),
        offers,
        document,
        sourceOrder,
        party.origin,
        party.publication,
        JSON.stringify(party.revisions ?? []),
        party.offersManaged,
      ],
    );
  });
}

export async function readStoredVenueDocuments(): Promise<unknown[]> {
  const rows = await db().query('select document from venue order by source_order, id');
  return documents(rows.rows);
}

export async function upsertStoredVenue(document: Record<string, unknown>): Promise<void> {
  const id = requiredText(document, 'id', 'venue');
  await withTransaction(async (client) => {
    const order = await client.query('select coalesce(max(source_order), 0) + 1 as next from venue');
    const sourceOrder = Number(order.rows[0]?.next ?? 1);
    await client.query(
      `insert into venue (id, name, city, country, iso_country, address, geo, map_url, document, source_order)
       values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9::jsonb, $10)
       on conflict (id) do update set
         name = excluded.name,
         city = excluded.city,
         country = excluded.country,
         iso_country = excluded.iso_country,
         address = excluded.address,
         geo = excluded.geo,
         map_url = excluded.map_url,
         document = excluded.document`,
      [
        id,
        text(document, 'name'),
        text(document, 'city'),
        text(document, 'country'),
        text(document, 'isoCountry'),
        text(document, 'address'),
        document.geo === undefined ? null : JSON.stringify(document.geo),
        text(document, 'mapUrl'),
        JSON.stringify(document),
        sourceOrder,
      ],
    );
  });
}

export async function readStoredArtist(id: string): Promise<Record<string, unknown> | undefined> {
  const rows = await db().query('select document from artist where id = $1', [id]);
  const document = rows.rows[0]?.document;
  if (typeof document !== 'object' || document === null || Array.isArray(document)) {
    return undefined;
  }
  return document as Record<string, unknown>;
}

export async function upsertStoredArtist(document: Record<string, unknown>): Promise<void> {
  await writeStoredArtist(document);
}

export async function insertStoredArtist(document: Record<string, unknown>, afterInsert: () => Promise<void>): Promise<boolean> {
  return writeStoredArtist(document, afterInsert);
}

async function writeStoredArtist(document: Record<string, unknown>, afterInsert?: () => Promise<void>): Promise<boolean> {
  const id = requiredText(document, 'id', 'artist');
  const name = requiredText(document, 'name', 'artist');
  return withTransaction(async (client) => {
    const order = await client.query('select coalesce(max(source_order), 0) + 1 as next from artist');
    const sourceOrder = Number(order.rows[0]?.next ?? 1);
    const result = await client.query(
      `insert into artist (id, name, country, iso_country, country_flag, genres, agencies, labels, stage, document, source_order)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, $10::jsonb, $11)
       on conflict (id) ${afterInsert ? 'do nothing' : `do update set
         name = excluded.name,
         country = excluded.country,
         iso_country = excluded.iso_country,
         country_flag = excluded.country_flag,
         genres = excluded.genres,
         document = excluded.document`}`,
      [
        id,
        name,
        text(document, 'country'),
        text(document, 'isoCountry'),
        text(document, 'countryFlag'),
        JSON.stringify(document.genres ?? []),
        document.agencies === undefined ? null : JSON.stringify(document.agencies),
        document.labels === undefined ? null : JSON.stringify(document.labels),
        text(document, 'stage'),
        JSON.stringify(document),
        sourceOrder,
      ],
    );
    if (result.rowCount === 0) return false;
    await afterInsert?.();
    return true;
  });
}

export async function readStoredProductions(): Promise<unknown[]> {
  const rows = await db().query('select document from production order by id');
  return rows.rows.map((row) => row.document);
}

export async function readStoredProduction(id: string): Promise<unknown | undefined> {
  const rows = await db().query('select document from production where id = $1', [id]);
  return rows.rows[0]?.document;
}

export async function insertStoredProduction(document: unknown): Promise<void> {
  const record = asRecord(document, 'production');
  await db().query('insert into production (id, version, party_id, document) values ($1, $2, $3, $4::jsonb)', [
    requiredText(record, 'id', 'production'),
    requiredNumber(record, 'version', 'production'),
    text(record, 'partyId'),
    JSON.stringify(record),
  ]);
}

export async function deleteStoredProduction(id: string): Promise<void> {
  await db().query('delete from production where id = $1', [id]);
}

export async function deleteStoredParty(id: string): Promise<boolean> {
  return withTransaction(async (client) => {
    await client.query('delete from guest_list where party_id = $1', [id]);
    await client.query('delete from production where party_id = $1', [id]);
    await client.query('delete from calendar_entry where party_id = $1', [id]);
    const removed = await client.query('delete from party where id = $1', [id]);
    return removed.rowCount === 1;
  });
}

export async function updateStoredProductionIfVersion(document: unknown, expectedVersion: number): Promise<boolean> {
  const record = asRecord(document, 'production');
  const result = await db().query(
    'update production set version = $1, party_id = $2, document = $3::jsonb where id = $4 and version = $5',
    [
      requiredNumber(record, 'version', 'production'),
      text(record, 'partyId'),
      JSON.stringify(record),
      requiredText(record, 'id', 'production'),
      expectedVersion,
    ],
  );
  return result.rowCount === 1;
}

const bookingsDeskId = 'desk';

export async function readStoredBookings(): Promise<unknown | undefined> {
  const rows = await db().query('select document from bookings_desk where id = $1', [bookingsDeskId]);
  return rows.rows[0]?.document;
}

export async function replaceStoredBookings(document: unknown, nextVersion: number, expectedVersion: number): Promise<boolean> {
  return withTransaction(async (client) => {
    const updated = await client.query(
      'update bookings_desk set version = $1, document = $2::jsonb where id = $3 and version = $4',
      [nextVersion, JSON.stringify(document), bookingsDeskId, expectedVersion],
    );
    if (updated.rowCount === 1) {
      return true;
    }
    if (expectedVersion !== 1) {
      return false;
    }
    const inserted = await client.query(
      'insert into bookings_desk (id, version, document) values ($1, $2, $3::jsonb) on conflict (id) do nothing',
      [bookingsDeskId, nextVersion, JSON.stringify(document)],
    );
    return inserted.rowCount === 1;
  });
}

type SocialTable = 'posts' | 'invites' | 'assignments' | 'assets' | 'extras';

const socialTables = {
  posts: 'social_post',
  invites: 'social_invite',
  assignments: 'social_assignment',
  assets: 'social_asset',
  extras: 'social_extra',
} as const;

export async function readStoredSocial(name: SocialTable): Promise<unknown[]> {
  const table = socialTables[name];
  const rows = await db().query(`select document from ${table} order by id`);
  return documents(rows.rows);
}

export async function readStoredSocialPost(id: string): Promise<unknown | undefined> {
  const rows = await db().query('select document from social_post where id = $1', [id]);
  return rows.rows[0]?.document;
}

export async function readStoredSocialAsset(id: string): Promise<unknown | undefined> {
  const rows = await db().query('select document from social_asset where id = $1', [id]);
  return rows.rows[0]?.document;
}

export async function readStoredSocialAssignmentsForUser(userId: string): Promise<unknown[]> {
  const rows = await db().query('select document from social_assignment where user_id = $1 order by id', [userId]);
  return documents(rows.rows);
}

export async function readStoredSocialPostsForParties(partyIds: readonly string[], productionId?: string): Promise<unknown[]> {
  if (partyIds.length === 0 && !productionId) {
    return [];
  }
  const rows = productionId
    ? await db().query("select document from social_post where party_id = any($1::text[]) or document->>'productionId' = $2 order by id", [partyIds, productionId])
    : await db().query('select document from social_post where party_id = any($1::text[]) order by id', [partyIds]);
  return documents(rows.rows);
}

export async function readStoredSocialAssetsForPost(postId: string): Promise<unknown[]> {
  const rows = await db().query('select document from social_asset where post_id = $1 order by id', [postId]);
  return documents(rows.rows);
}

export async function readStoredSocialExtrasForParty(partyId: string): Promise<unknown[]> {
  const rows = await db().query('select document from social_extra where party_id = $1 order by id', [partyId]);
  return documents(rows.rows);
}

export async function replaceStoredSocial(name: SocialTable, records: readonly unknown[]): Promise<void> {
  const table = socialTables[name];
  await withTransaction(async (client) => {
    await client.query(`delete from ${table}`);
    for (const input of records) {
      const record = asRecord(input, name);
      switch (name) {
        case 'posts':
          await client.query('insert into social_post (id, version, party_id, document) values ($1, $2, $3, $4::jsonb)', [
            requiredText(record, 'id', name),
            requiredNumber(record, 'version', name),
            requiredText(record, 'partyId', name),
            JSON.stringify(record),
          ]);
          break;
        case 'invites':
          await client.query('insert into social_invite (id, document) values ($1, $2::jsonb)', [requiredText(record, 'id', name), JSON.stringify(record)]);
          break;
        case 'assignments':
          await client.query('insert into social_assignment (id, user_id, party_id, document) values ($1, $2, $3, $4::jsonb)', [
            requiredText(record, 'id', name),
            requiredText(record, 'userId', name),
            requiredText(record, 'partyId', name),
            JSON.stringify(record),
          ]);
          break;
        case 'assets':
          await client.query('insert into social_asset (id, post_id, document) values ($1, $2, $3::jsonb)', [
            requiredText(record, 'id', name),
            requiredText(record, 'postId', name),
            JSON.stringify(record),
          ]);
          break;
        case 'extras':
          await client.query('insert into social_extra (id, party_id, document) values ($1, $2, $3::jsonb)', [
            requiredText(record, 'id', name),
            requiredText(record, 'partyId', name),
            JSON.stringify(record),
          ]);
          break;
        default: {
          const unexpected: never = name;
          throw new Error(unexpected);
        }
      }
    }
  });
}

export async function upsertStoredSocialPost(document: unknown): Promise<void> {
  await upsertStoredSocialPosts([document]);
}

export async function upsertStoredSocialPosts(documents: readonly unknown[], insertOnly = false): Promise<void> {
  if (documents.length === 0) {
    return;
  }
  const rows = documents.map((document) => {
    const record = asRecord(document, 'social post');
    return [
      requiredText(record, 'id', 'social post'),
      requiredNumber(record, 'version', 'social post'),
      requiredText(record, 'partyId', 'social post'),
      JSON.stringify(record),
    ];
  });
  const width = 4;
  const chunkSize = 100;
  for (let offset = 0; offset < rows.length; offset += chunkSize) {
    const chunk = rows.slice(offset, offset + chunkSize);
    const values: unknown[] = [];
    const tuples = chunk.map((row, rowIndex) => {
      values.push(...row);
      return `($${rowIndex * width + 1}, $${rowIndex * width + 2}, $${rowIndex * width + 3}, $${rowIndex * width + 4}::jsonb)`;
    });
    await db().query(
      `insert into social_post (id, version, party_id, document) values ${tuples.join(', ')}
       on conflict (id) ${insertOnly ? 'do nothing' : 'do update set version = excluded.version, party_id = excluded.party_id, document = excluded.document'}`,
      values,
    );
  }
}

export async function deleteStoredSocialPosts(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) {
    return;
  }
  await db().query('delete from social_post where id = any($1::text[])', [ids]);
}

export async function updateStoredSocialPostIfVersion(document: unknown, expectedVersion: number, store = db()): Promise<boolean> {
  const record = asRecord(document, 'social post');
  const result = await store.query(
    'update social_post set version = $1, party_id = $2, document = $3::jsonb where id = $4 and version = $5',
    [
      requiredNumber(record, 'version', 'social post'),
      requiredText(record, 'partyId', 'social post'),
      JSON.stringify(record),
      requiredText(record, 'id', 'social post'),
      expectedVersion,
    ],
  );
  return result.rowCount === 1;
}

export async function commitStoredSocialUpload(post: unknown, expectedVersion: number, asset: unknown): Promise<boolean> {
  const record = asRecord(asset, 'social asset');
  return withTransaction(async (client) => {
    if (!await updateStoredSocialPostIfVersion(post, expectedVersion, client)) return false;
    await client.query('insert into social_asset (id, post_id, document) values ($1, $2, $3::jsonb)', [
      requiredText(record, 'id', 'social asset'),
      requiredText(record, 'postId', 'social asset'),
      JSON.stringify(record),
    ]);
    return true;
  });
}

export async function readStoredSocialCalendarToken(): Promise<string | undefined> {
  const rows = await db().query('select token from social_calendar_feed where id = $1', ['default']);
  const token = rows.rows[0]?.token;
  return typeof token === 'string' && token !== '' ? token : undefined;
}

export async function writeStoredSocialCalendarToken(token: string): Promise<void> {
  await db().query(
    `insert into social_calendar_feed (id, token) values ('default', $1)
     on conflict (id) do update set token = excluded.token`,
    [token],
  );
}

export async function replaceStoredProductions(documents: readonly unknown[]): Promise<void> {
  await withTransaction(async (client) => {
    await client.query('delete from production');
    for (const document of documents) {
      const record = asRecord(document, 'production');
      await client.query('insert into production (id, version, party_id, document) values ($1, $2, $3, $4::jsonb)', [
        requiredText(record, 'id', 'production'),
        requiredNumber(record, 'version', 'production'),
        text(record, 'partyId'),
        JSON.stringify(record),
      ]);
    }
  });
}

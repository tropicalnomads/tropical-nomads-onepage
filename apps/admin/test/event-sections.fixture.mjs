import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import {
  attachVerifiedSignIn,
  defaultGuestListNames,
  emptyProduction,
  normalizeAccountEmail,
  parseArtistBooking,
  parseDoorInvite,
  parseGuestList,
  parseProduction,
  parseSocialExtra,
  parseSocialPost,
} from 'tropical-nomads-shared';
import { checkInTicket } from '../../api/src/check-in.ts';
import { applyProductionCommand, readProductionCommand } from '../../api/src/production.ts';
import { doorTakingsDescription } from '../src/door-revenue.ts';
import { publicLineupFromProduction } from '../src/public-lineup.ts';

// Use API_BASE_URL and ACCOUNT_SESSION_SECRET below for both Next build and start.
const host = '127.0.0.1';
export const apiPort = 4981;
export const apiOrigin = `http://${host}:${apiPort}`;
export const origin = `http://${host}:4982`;
export const secret = 'synthetic-admin-events-overview-test-key';
export const sessions = createSessionTools(() => secret);

export const partyId = 'sections-show';
export const emptyPartyId = 'sections-empty';
export const looseId = 'sections-loose';
export const promotedId = 'sections-promoted';
export const productionId = `${partyId}-production`;
export const base = `/admin/events/${partyId}`;
export const emptyBase = `/admin/events/${emptyPartyId}`;
export const looseBase = `/production/${looseId}`;
export const promotedBase = `/admin/events/${promotedId}`;
export const longName = 'IntercontinentalPsychedelicGatheringAndSolsticeRetrospective';
export const title = `Tropical Sessions — ${longName}`;

const year = new Date().getUTCFullYear() - 1;
export const day = `${year}-10-17`;
export const dateStart = `${day}T21:00:00.000Z`;
export const dateEnd = `${year}-10-18T04:30:00.000Z`;
const stamp = `${year}-10-01T10:00:00.000Z`;

function parsed(result) {
  assert.ok(result.ok, result.errors?.join('; '));
  return result.value;
}

function profile(sub, role = sub) {
  const { profile } = parsed(attachVerifiedSignIn([], {
    sub, provider: 'cognito', providerSubject: sub, email: `${sub}@example.test`,
    emailVerified: true, username: sub, givenName: 'Fixture', familyName: sub,
  }, stamp));
  return { ...profile, role };
}

const accounts = {
  schemaVersion: 1,
  profiles: ['admin', 'user', 'door', 'designer'].map((role) => profile(role)),
  billingAddresses: [],
  paymentMethods: [],
};
export const venue = {
  id: 'sections-venue', name: 'Northlight Warehouse', city: 'Utrecht', country: 'NL',
  address: '14 Longwater Industrial Quarter',
};
export const artists = [
  { id: 'lanterns', name: 'Lanterns', country: 'Portugal', isoCountry: 'PT', genres: ['Psytrance'] },
  { id: 'kinetic', name: 'Kinetic', country: 'Netherlands', isoCountry: 'NL', genres: ['Progressive'] },
  { id: 'echo', name: 'Echo', country: 'Ireland', isoCountry: 'IE', genres: ['Progressive'] },
  { id: 'afterlight', name: 'AfterlightIntercontinentalTransmissionsCollective', country: 'Brazil', isoCountry: 'BR', genres: ['Forest'] },
];
export const mainStageId = 'stage-main';
export const sideStageId = 'stage-side';
export const lanternsSlotId = 'slot-lanterns';
export const booking = parsed(parseArtistBooking({
  id: 'artist:lanterns', name: 'Lanterns', email: 'lanterns@example.test', phone: '',
  contract: 'needed', feeCents: 45_000, paidCents: 12_500,
  rider: 'Two CDJs and a monitor', logistics: 'Meet at the arrivals desk', stay: 'Northlight Hotel',
  arrivesAt: `${day}T16:30`, departsAt: `${year}-10-18T10:00`, files: [],
}));
const slot = { logistics: false, kit: false, posted: false };
export const stages = [
  { id: mainStageId, name: 'Main stage', endsAt: '04:00', slots: [
    { ...slot, id: lanternsSlotId, startsAt: '21:00', artistName: 'Lanterns', artistId: 'lanterns', genre: 'Psytrance', country: 'PT', kit: true },
    { ...slot, id: 'slot-b2b', startsAt: '23:30', artistName: 'Kinetic B2B Echo', artistId: 'kinetic', artistIds: ['kinetic', 'echo'], genre: 'Progressive', country: 'NL', logistics: true },
    { ...slot, id: 'slot-afterlight', startsAt: '01:30', artistName: artists[3].name, artistId: artists[3].id, genre: 'Forest', country: 'BR' },
  ] },
  { id: sideStageId, name: 'Side stage', slots: [] },
];
export const wallets = [
  { id: 'crew-wallet', name: 'Fixture crew', kind: 'person', userSub: 'admin' },
  { id: 'door-wallet', name: 'DoorTakingsAndInternationalReimbursementsWallet', kind: 'account' },
];
export const expense = {
  id: 'venue-cost', kind: 'outflow', category: 'venue', walletId: wallets[0].id,
  actualCents: 178_532, forecastCents: 205_000, description: 'Hall rental and sound reinforcement',
  at: day, hasInvoice: true, source: 'app',
};
const takings = {
  id: 'cash-takings', kind: 'inflow', channel: 'cash', walletId: wallets[1].id,
  actualCents: 23_950, description: doorTakingsDescription, at: day, hasInvoice: false, source: 'app',
};
export const task = {
  id: 'pay-sound', title: 'Pay the sound crew', status: 'to_pay', dueOn: day,
  notes: 'Confirm the invoice with the production team.', ownerWalletId: wallets[0].id,
};
export const logisticsItem = {
  id: 'lanterns-pickup', taskId: 'airport-pickup', bookingId: booking.id, artistName: 'Lanterns',
  kind: 'pickup', detail: 'InternationalArrivalsMeetingPointByTheNorthernEntrance',
  when: `${day}T17:00`, ownerWalletId: wallets[0].id,
};
const logisticsTask = {
  id: logisticsItem.taskId, title: 'Meet Lanterns at arrivals', status: 'open',
  ownerWalletId: logisticsItem.ownerWalletId, dueOn: day, notes: logisticsItem.detail,
};
export const offers = [
  { name: 'General admission', amount: 25, currency: 'EUR', capacity: 150 },
  { name: 'LateNightIntercontinentalWarehouseAdmission', amount: 32.5, currency: 'EUR', capacity: 50 },
];
export const ticketSales = [{ partyId, offerName: offers[0].name, sold: 2 }];

function production(id, name, details = {}) {
  const initial = emptyProduction({
    id, title: name, dateStart, city: venue.city, venueName: venue.name,
    brand: 'tropical-groove', currency: 'EUR', now: stamp,
  });
  return parsed(parseProduction({
    ...initial,
    ...details,
    wallets: [...(details.wallets ?? []), ...initial.wallets],
  }));
}

function party(id, name, publication = 'published', details = {}) {
  return {
    id, origin: 'admin', publication, revisions: [],
    event: { id, title: name, dateStart, timezone: 'Europe/Amsterdam', description: '', offers: [], ...details },
  };
}

export const show = {
  party: party(partyId, title, 'published', {
    dateEnd, venue, offers,
    description: `A late-night warehouse event with two stages, visiting artists, a door crew, and a long description for editing.\n\n${longName} returns this autumn.`,
    ...publicLineupFromProduction({ stages }, artists),
    links: { instagram: 'https://www.instagram.com/tropicalnomads.events/' },
  }),
  production: production(productionId, title, {
    partyId, status: 'done', budgetCents: 192_000, ticketGoal: 160, attendance: 87, ticketing: 'platform',
    wallets, stages, artistBookings: [booking],
    lines: [expense, takings, {
      ...expense, id: 'artist-cost', category: 'lineup', description: 'Lanterns artist fee', actualCents: 45_000, forecastCents: 45_000,
    }, {
      id: 'crew-transfer', kind: 'transfer', walletId: wallets[1].id, counterWalletId: wallets[0].id,
      actualCents: 3_000, description: 'Crew repayment', at: day, hasInvoice: false, source: 'app',
    }],
    tasks: [
      task, logisticsTask,
      { ...task, id: 'long-task', title: `ConfirmBacklineFor${longName}`, status: 'doing' },
      { ...task, id: 'completed-task', title: 'Test the spare decks', status: 'done' },
    ],
    scenarios: [{ id: 'sections-actual', name: 'Real', kind: 'actual', lots: [
      { id: 'door-paid', name: 'Door admission', priceCents: 3_000, priceWithFeeCents: 3_000, quantity: 14, free: false },
      { id: 'door-crew', name: 'Crew', priceCents: 0, priceWithFeeCents: 0, quantity: 8, free: true },
    ] }],
    logisticsItems: [logisticsItem],
    travel: [{
      id: 'artist-travel', person: 'Echo', arrivesAt: `${day}T15:00`, departsAt: `${year}-10-18T12:15`,
      fromPlace: 'Dublin Airport', toPlace: venue.name, stay: 'Northlight Hotel',
    }],
    runs: [{ id: 'venue-run', at: `${day}T19:00`, origin: 'Northlight Hotel', destination: venue.name }],
  }),
};
export const empty = {
  party: party(emptyPartyId, 'New event', 'draft'),
  production: production(`${emptyPartyId}-production`, 'New event', { partyId: emptyPartyId, city: '', venueName: '' }),
};
export const loose = production(looseId, 'Independent warehouse production', {
  dateStart: `${year}-11-08T19:30:00.000Z`, wallets, stages: [stages[1]],
});
export const promoted = party(promotedId, 'Promoted warehouse night', 'published', {
  external: true, venue, links: { tickets: 'https://tickets.example.test/promoted' },
});

export const guestLists = [partyId, emptyPartyId].flatMap((id) => [
  ...defaultGuestListNames.map((name) => parsed(parseGuestList({
    id: `${id}-${name.toLowerCase()}`, partyId: id, name, createdAt: stamp,
    guests: [], amount: 0, channel: 'door', locked: true,
  }))),
  ...(id !== partyId ? [] : [parsed(parseGuestList({
    id: 'fixture-list', partyId, name: 'FriendsAndInternationalProductionGuests', createdAt: stamp,
    amount: 0, channel: 'door', locked: false, guests: [{
      id: 'fixture-guest', name: 'Alex FixtureGuest', email: 'guest@example.test', addedAt: stamp,
      observation: 'Crew guest arriving after midnight',
    }],
  }))]),
]);
export const initialInvite = {
  id: 'fixture-door-invite', email: 'door@example.test', userId: 'door', partyIds: [partyId], revoked: false,
};
const order = {
  id: 'fixture-order', userId: 'user', traceId: 'fixture-payment', purpose: 'tickets', createdAt: stamp,
  lines: [{ kind: 'ticket', partyId, offerName: offers[0].name, quantity: 2 }],
};
const trace = {
  id: order.traceId, userId: order.userId, amount: 50, currency: 'EUR',
  purpose: order.purpose, status: 'confirmed', reference: 'fixture-reference',
};
export const tickets = ['Avery', 'Casey'].map((name, index) => ({
  id: `fixture-ticket-${index + 1}`, partyId, buyerId: order.userId, traceId: trace.id,
  validForEntry: true, secret: 'unused-fixture-ticket-secret', createdAt: stamp,
  ownerName: `${name} IntercontinentalFixtureParticipant`,
  ownerEmail: `${name.toLowerCase()}-international-participant@example.test`,
}));
export const adminOrders = [{
  id: order.id, status: trace.status, purpose: order.purpose, currency: trace.currency, amount: trace.amount,
  createdAt: stamp, buyer: 'Fixture buyer', city: venue.city, country: venue.country,
  lines: [{ kind: 'ticket', name: title, detail: offers[0].name, partyId, quantity: 2, ticketId: tickets[0].id }],
}];
export const socialPost = parsed(parseSocialPost({
  id: 'sections-post', version: 1, partyId, productionId,
  brand: '@tropicalnomads.events', accounts: ['@tropicalnomads.events'], collabAccounts: [],
  type: 'custom', kind: 'feed', medium: 'static', name: `Warehouse campaign — ${longName}`,
  scheduledOn: day, hour: '18:00', timezone: show.party.event.timezone, caption: 'A synthetic warehouse campaign.',
  status: 'planned', designer: 'designer', artDueOn: day, reviewDueOn: day, imported: false,
  channels: ['instagram'], createdAt: stamp, updatedAt: stamp,
}));
export const socialExtra = parsed(parseSocialExtra({
  id: 'sections-social-extra', partyId, kind: 'decor', name: 'Northlight art installation', note: 'Warehouse artwork.',
}));

const commandTypes = new Set([
  'add-stage', 'rename-stage', 'set-stage-end', 'add-slot', 'save-slot', 'remove-slot', 'move-slot', 'reorder-slot',
  'add-task', 'set-task', 'launch-task',
  'add-line', 'remove-line', 'set-expense-amount', 'set-expense-detail', 'add-wallet', 'set-crowd',
  'add-logistics', 'set-logistics', 'remove-logistics', 'add-travel', 'remove-travel', 'add-run', 'remove-run',
]);
const adminReads = new Set([
  'admin-parties', 'list-productions', 'read-production', 'admin-orders', 'accounts', 'snapshot',
  'guest-lists', 'ensure-guest-lists', 'list-social', 'list-social-extras', 'list-designer-invites', 'list-social-designers',
  'read-social-calendar',
]);
const callerReads = new Set([
  'admin-parties', 'list-productions', 'read-production', 'guest-lists', 'ensure-guest-lists', 'list-designer-invites',
]);
const designerReads = new Set(['list-social', 'list-social-designers', 'read-social-calendar']);
const writes = new Set(['change-production', 'publish-party-lineup', 'save-artist-booking', 'invite-door', 'revoke-door', 'check-in-ticket']);
const controllable = new Set([...adminReads, ...writes, ...commandTypes]);

function sessionRole(cookie) {
  const prefix = `${sessionCookieName}=`;
  const token = cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length);
  return token && sessions.readSessionSub(decodeURIComponent(token));
}

async function requestPayload(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 128_000) throw new Error('fixture request is too large');
    chunks.push(chunk);
  }
  const { token } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  return sessions.openPayload(token);
}

export async function startFixture() {
  assert.equal(process.env.ACCOUNT_SESSION_SECRET ?? secret, secret, 'Use the synthetic fixture session secret');
  const parties = structuredClone([show.party, empty.party, promoted]);
  const productions = new Map(structuredClone([show.production, empty.production, loose]).map((show) => [show.id, show]));
  const invites = [structuredClone(initialInvite)];
  let checkIns = [{ id: 'fixture-check-in', partyId, actorId: 'door', at: dateStart, result: 'accepted', ticketId: tickets[0].id }];
  const calls = [];
  const unexpected = [];
  const holds = new Map();
  const failures = new Map();
  const profiles = new Map(accounts.profiles.map((profile) => [profile.sub, profile]));
  const readParty = (id) => parties.find((party) => party.id === id);
  const publicEvents = () => parties.filter((party) => party.publication === 'published').map((party) => party.event);
  const snapshot = () => ({
    accounts, tickets, orders: [order], invites, guestLists, traces: [trace], checkIns,
    parties: parties.filter((party) => party.publication === 'published').map((party) => ({ ...party.event, publication: party.publication })),
    eventIds: [partyId],
    titles: parties.map(({ id, event }) => [id, event.title]),
  });

  function read(action, input) {
    switch (action) {
      case 'admin-parties': return parties;
      case 'list-productions': return [...productions.values()];
      case 'read-production': {
        assert.ok(productions.has(input.id), 'Unknown fixture production');
        return productions.get(input.id);
      }
      case 'admin-orders': return adminOrders;
      case 'accounts': return accounts;
      case 'snapshot': return snapshot();
      case 'guest-lists':
      case 'ensure-guest-lists':
        assert.ok(readParty(input.partyId), 'Unknown party for guest lists');
        return guestLists.filter((list) => list.partyId === input.partyId);
      case 'list-social':
        return [socialPost].filter((post) => (!input.partyIds && !input.productionId)
          || input.partyIds?.includes(post.partyId) || input.productionId === post.productionId);
      case 'list-social-designers': return [{ id: 'designer', name: 'Fixture designer' }];
      case 'list-social-extras':
        return input.partyId === partyId ? [socialExtra] : [];
      case 'list-designer-invites': return [];
      case 'read-social-calendar': return { token: 'fixture-calendar-token' };
      default: throw new Error(`Unknown fixture read: ${action}`);
    }
  }

  function write(action, input) {
    const now = new Date().toISOString();
    switch (action) {
      case 'change-production':
      case 'save-artist-booking': {
        const current = productions.get(input.id);
        assert.ok(current, 'Unknown fixture production');
        assert.ok(Number.isInteger(input.version), 'Expected production version');
        if (input.version !== current.version) throw new Error('production was changed');
        if (action === 'change-production') {
          const next = applyProductionCommand(current, readProductionCommand(input.command), now);
          productions.set(next.id, next);
          return next;
        }
        assert.ok(input.change?.booking && !input.change.upload && !input.change.removeId, 'Fixture only saves booking fields');
        const records = current.artistBookings ?? [];
        const info = parsed(parseArtistBooking({
          ...input.change.booking, files: records.find(({ id }) => id === input.change.booking.id)?.files ?? [],
        }));
        productions.set(current.id, {
          ...current, version: current.version + 1, updatedAt: now,
          artistBookings: [...records.filter(({ id }) => id !== info.id), info],
        });
        return { ok: true };
      }
      case 'publish-party-lineup': {
        const party = readParty(input.id);
        assert.ok(party && !party.event.external, 'Expected a native fixture party');
        assert.ok(Array.isArray(input.stages) && Array.isArray(input.cardArtists) && input.cardArtists.length > 0);
        assert.ok(input.cardArtists.every((name) => typeof name === 'string' && name.trim()));
        assert.ok(input.stages.every((stage) => typeof stage.name === 'string'
          && Array.isArray(stage.genres) && stage.genres.every((genre) => typeof genre === 'string')
          && Array.isArray(stage.artists) && stage.artists.every((artist) => typeof artist.name === 'string')));
        Object.assign(party.event, { stages: input.stages, cardArtists: input.cardArtists });
        return party;
      }
      case 'invite-door': {
        assert.deepEqual(input.partyIds, [partyId], 'Expected the published fixture party');
        assert.equal(typeof input.email, 'string', 'Expected staff email');
        const email = normalizeAccountEmail(input.email);
        if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error('email is not an email');
        const invite = parsed(parseDoorInvite({
          id: `fixture-door-invite-${invites.length + 1}`, email,
          partyIds: input.partyIds, revoked: false,
        }, { partyIds: [partyId] }));
        invites.push(invite);
        return invite;
      }
      case 'revoke-door': {
        const invite = invites.find((item) => item.id === input.inviteId && !item.revoked);
        assert.ok(invite, 'Unknown or revoked fixture invite');
        invite.revoked = true;
        return invite;
      }
      case 'check-in-ticket': {
        const next = checkInTicket(accounts, invites, tickets, [trace], checkIns, input.caller, input.partyId, input.ticketId, [partyId], now);
        checkIns = next.checkIns;
        return next.outcome;
      }
      default: throw new Error(`Unknown fixture write: ${action}`);
    }
  }

  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    const reply = (result) => json({ ok: true, result });
    const error = (status, message) => json({ ok: false, error: message }, status);
    if (req.method === 'GET') {
      if (req.url === '/ticket-sales') return json({ sales: ticketSales });
      if (req.url === '/artists') return json({ artists });
      if (req.url === '/venues') return json({ venues: [venue] });
      if (req.url === '/partners') return json({ partners: [] });
      if (req.url === '/guest-list-offers') return json({ offers: [] });
      if (req.url === '/events/upcoming') return json({ events: [] });
      if (['/catalog', '/events', '/events/past'].includes(req.url)) {
        return json({ events: publicEvents(), artists, venues: [venue] });
      }
    }
    if (req.method !== 'POST' || req.url !== '/private') {
      unexpected.push(`${req.method} ${req.url}`);
      return error(404, 'Unknown fixture route');
    }
    let profile;
    let payload;
    try {
      profile = profiles.get(sessionRole(req.headers.cookie));
      if (!profile) return error(403, 'Fixture session is required');
      payload = await requestPayload(req);
    } catch {
      return error(400, 'Invalid fixture request');
    }
    if (!payload || typeof payload.action !== 'string') return error(403, 'Fixture payload is required');
    const { role, sub } = profile;
    const { action, input = {} } = payload;
    calls.push({ role, action, input: structuredClone(input) });
    if (action === 'session-profile') return reply(profile);
    if (role === 'door' && action === 'snapshot') return reply(snapshot());
    if (role === 'door' && ['guest-lists', 'ensure-guest-lists'].includes(action)) {
      const allowed = input?.caller?.role === role && input.caller.actorId === sub
        && invites.some((invite) => !invite.revoked && invite.userId === sub && invite.partyIds.includes(input.partyId));
      return allowed ? reply(read(action, input)) : error(403, 'Fixture door invite is required');
    }
    if (role === 'designer' && designerReads.has(action)) return reply(action === 'list-social' ? [] : read(action, input));
    if (role !== 'admin') return error(403, 'Fixture administrator is required');
    if (!adminReads.has(action) && !writes.has(action)) {
      unexpected.push(`${role}: ${action}`);
      return error(405, 'Unexpected fixture action');
    }
    if (callerReads.has(action) || writes.has(action)) {
      if (input?.caller?.role !== 'admin' || input.caller.actorId !== sub) return error(403, 'Invalid fixture caller');
    }
    const command = action === 'change-production' ? input.command?.type : undefined;
    if (action === 'change-production' && !commandTypes.has(command)) {
      unexpected.push(`${action}: ${command}`);
      return error(405, 'Unexpected fixture production command');
    }
    try {
      const gate = holds.get(command) ?? holds.get(action);
      if (gate && !gate.used) {
        gate.used = true;
        gate.arrive();
        await gate.wait;
      }
      const key = failures.has(command) ? command : action;
      if (failures.has(key)) {
        const mode = failures.get(key);
        failures.delete(key);
        return error(mode === 'conflict' ? 409 : 422, mode === 'conflict' ? 'production was changed' : 'production was not saved');
      }
      return reply(adminReads.has(action) ? read(action, input) : write(action, input));
    } catch (failure) {
      if (failure.code === 'ERR_ASSERTION') unexpected.push(`${action}: ${failure.message}`);
      return error(failure.message === 'production was changed' ? 409 : 422, failure.message);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(apiPort, host, resolve);
  });

  return {
    calls,
    unexpected,
    readProduction: (id = productionId) => structuredClone(productions.get(id)),
    readParty: (id = partyId) => structuredClone(readParty(id)),
    readInvites: () => structuredClone(invites),
    readCheckIns: () => structuredClone(checkIns),
    hold(key) {
      assert.ok(controllable.has(key) && !holds.has(key), `Invalid or already held fixture key: ${key}`);
      const { promise: arrived, resolve: arrive } = Promise.withResolvers();
      const { promise: wait, resolve: resume } = Promise.withResolvers();
      const release = () => {
        if (holds.get(key) === gate) holds.delete(key);
        resume();
      };
      const gate = { arrive, wait, release, used: false };
      holds.set(key, gate);
      return { arrived, release };
    },
    failNext(key, mode = 'invalid') {
      assert.ok(controllable.has(key) && !failures.has(key), `Invalid or already failing fixture key: ${key}`);
      assert.ok(['invalid', 'conflict'].includes(mode), `Unknown fixture failure: ${mode}`);
      failures.set(key, mode);
    },
    close() {
      for (const gate of holds.values()) gate.release();
      return new Promise((resolve, reject) => server.close((failure) => failure ? reject(failure) : resolve()));
    },
  };
}

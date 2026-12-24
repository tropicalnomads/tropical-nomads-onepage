import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  declareLookup,
  lookups,
  parseArtistOffer,
  parseBillingAddress,
  parseCalendarEntry,
  parseConsents,
  parseEmailTemplate,
  parseParty,
  parseIssuedTicket,
  parseGuestList,
  parseOrder,
  parsePaymentMethod,
  parseTicketOwners,
  parsePaymentTrace,
  parseProfile,
  parseProfiles,
  parseQrPayload,
  qrPayloadText,
  parseStockCounts,
  publishedSchemas,
  schemas,
  ticketSecretMatches,
} from '../src/index.ts';

const party = {
  id: 'party-1',
  title: 'Tropical Groove',
  dateStart: '2026-12-01',
  venue: { id: 'venue-1', city: 'Lisbon', country: 'Portugal', isoCountry: 'PT' },
  links: { goabase: 'https://www.goabase.net/party/party-1' },
};

const address = {
  id: 'addr-1',
  recipientName: 'Ada Lovelace',
  line1: '1 Rua',
  city: 'Lisbon',
  region: 'Lisbon',
  postalCode: '1000-001',
  country: 'PT',
};

function profile(username: string, overrides: Record<string, unknown> = {}) {
  return {
    sub: `sub-${username}`,
    email: `${username}@example.com`,
    emailVerified: true,
    username,
    givenName: 'Ada',
    familyName: 'Lovelace',
    providers: [{ provider: 'cognito', subject: `sub-${username}` }],
    createdAt: '2026-11-08T00:00:00Z',
    updatedAt: '2026-11-08T00:00:00Z',
    status: 'active',
    role: 'user',
    ...overrides,
  };
}

const paymentMethod = {
  id: 'pm-1',
  userId: 'user-1',
  type: 'card',
  providerCustomerReference: 'cus_1',
  providerMethodReference: 'pm_1',
  brand: 'visa',
  last4: '4242',
  expiryMonth: 12,
  expiryYear: 2028,
  billingAddressId: 'addr-1',
  status: 'active',
};

function template(id: string, marketing: boolean) {
  return {
    id,
    purpose: id,
    marketing,
    subject: { en: 'Subject', pt: 'Assunto' },
    body: { en: 'Body', pt: 'Corpo' },
  };
}

function omit(value: object, key: string): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...value };
  delete copy[key];
  return copy;
}

function consent(id: string, subjectId: string, stopToken: string) {
  return {
    id,
    subjectKind: 'account',
    subjectId,
    purpose: 'new-party',
    consentedAt: '2026-11-08T00:00:00Z',
    stopToken,
  };
}

describe('schemas', () => {
  it('names every record and keeps secrets off the published field lists', () => {
    const names = [
      'party',
      'artist',
      'venue',
      'partner',
      'label',
      'agency',
      'calendarEntry',
      'profile',
      'billingAddress',
      'paymentMethod',
      'order',
      'paymentTrace',
      'issuedTicket',
      'checkIn',
      'doorInvite',
      'product',
      'stockCount',
      'stockCorrection',
      'marketingConsent',
      'emailTemplate',
      'emailSend',
      'outsideParty',
      'artistOffer',
      'socialPost',
      'socialInvite',
      'socialAssignment',
      'socialAsset',
      'socialExtra',
    ];
    for (const name of names) {
      assert.ok(name in schemas, name);
    }
    for (const name of publishedSchemas) {
      assert.equal((schemas[name] as readonly string[]).includes('secret'), false, name);
    }
  });

  it('parses a minimal party and rejects a missing date or a ticket secret', () => {
    assert.equal(parseParty(party).ok, true);
    assert.equal(parseParty(omit(party, 'dateStart')).ok, false);
    assert.equal(parseParty({ ...party, secret: 'ticket-secret' }).ok, false);
  });

  it('keeps a headliner list, including an empty one, and drops null', () => {
    const named = parseParty({ ...party, headliners: ['Burn in Noise', 'Atohmic'] });
    assert.equal(named.ok, true);
    if (named.ok) {
      assert.deepEqual(named.value.headliners, ['Burn in Noise', 'Atohmic']);
    }
    const empty = parseParty({ ...party, headliners: [] });
    assert.equal(empty.ok, true);
    if (empty.ok) {
      assert.deepEqual(empty.value.headliners, []);
    }
    const absent = parseParty({ ...party, headliners: null });
    assert.equal(absent.ok, true);
    if (absent.ok) {
      assert.equal(absent.value.headliners, undefined);
    }
    assert.equal(parseParty({ ...party, headliners: [''] }).ok, false);
    assert.equal((schemas.party as readonly string[]).includes('headliners'), true);
  });

  it('rejects a profile without a username or a name, and a role outside the list', () => {
    const parsed = parseProfile(profile('ada'));
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal('marketingConsent' in parsed.value, false);
    }
    assert.equal(parseProfile(omit(profile('ada'), 'username')).ok, false);
    assert.equal(parseProfile(omit(profile('ada'), 'givenName')).ok, false);
    assert.equal(parseProfile(profile('ada', { role: 'guest' })).ok, false);
    assert.equal(parseProfile(profile('ada', { marketingConsent: { consentedAt: '2026-11-08T00:00:00Z' } })).ok, false);
  });

  it('rejects a billing address without a country and a card number or CVC', () => {
    assert.equal(parseBillingAddress(address).ok, true);
    assert.equal(parseBillingAddress(omit(address, 'country')).ok, false);
    assert.equal(parsePaymentMethod({ ...paymentMethod, cardNumber: '4242424242424242' }).ok, false);
    assert.equal(parsePaymentMethod({ ...paymentMethod, cvc: '123' }).ok, false);
    assert.equal(parsePaymentMethod(paymentMethod).ok, true);
    const trace = {
      id: 'trace-1',
      userId: 'user-1',
      amount: 20,
      currency: 'USD',
      purpose: 'tickets',
      reference: 'ref-1',
      status: 'pending_provider',
    };
    assert.equal(parsePaymentTrace(trace).ok, true);
    assert.equal(parsePaymentTrace({ ...trace, status: 'confirmed' }).ok, true);
    assert.equal(parsePaymentTrace({ ...trace, status: 'paid' }).ok, false);
    assert.equal(parseParty({ ...party, draft: true }).ok, false);
  });

  it('parses a ticket id plus secret and rejects a public party id alone', () => {
    const parsed = parseQrPayload({ id: 'ticket-1', secret: 'not-the-party' });
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.deepEqual(parsed.value, { id: 'ticket-1', secret: 'not-the-party' });
    }
    assert.equal(parseQrPayload({ partyId: 'party-1' }).ok, false);
    assert.equal(parseQrPayload({ id: 'party-1' }).ok, false);
    const text = qrPayloadText({ id: 'ticket-1', secret: 'not-the-party' });
    assert.equal(text.ok, true);
    if (text.ok) {
      assert.equal(text.value, '{"id":"ticket-1","secret":"not-the-party"}');
    }
    assert.equal(qrPayloadText({ partyId: 'party-1' }).ok, false);
    assert.equal(qrPayloadText('party-1').ok, false);
    assert.equal(ticketSecretMatches('not-the-party', 'not-the-party'), true);
    assert.equal(ticketSecretMatches('not-the-party', 'other-secret'), false);
  });

  it('checks marketing flags on the fixed templates', () => {
    assert.equal(parseEmailTemplate(template('new-party', false)).ok, false);
    assert.equal(parseEmailTemplate(template('ticket-purchase', true)).ok, false);
    assert.equal(parseEmailTemplate(template('new-party', true)).ok, true);
    assert.equal(parseEmailTemplate(template('ticket-purchase', false)).ok, true);
  });

  it('rejects an offer whose party id is a public event id', () => {
    const offer = { id: 'offer-1', outsidePartyId: 'party-1', artistId: 'artist-1' };
    assert.equal(parseArtistOffer(offer, { publicPartyIds: ['party-1'], artistIds: ['artist-1'] }).ok, false);
    assert.equal(
      parseArtistOffer(
        { ...offer, outsidePartyId: 'outside-1' },
        { publicPartyIds: ['party-1'], artistIds: ['artist-1'], outsidePartyIds: ['outside-1'] },
      ).ok,
      true,
    );
  });

  it('rejects a second username, stock row, or consent subject', () => {
    assert.equal(parseProfiles([profile('ada'), profile('ada', { sub: 'other', email: 'other@example.com' })]).ok, false);
    assert.equal(
      parseStockCounts([
        { productId: 'hw', size: 'M', count: 1 },
        { productId: 'hw', size: 'M', count: 2 },
      ]).ok,
      false,
    );
    assert.equal(
      parseStockCounts([
        { productId: 'hw', size: 'M', count: 1 },
        { productId: 'hw', size: 'G', count: 2 },
      ]).ok,
      true,
    );
    const tokenA = 'stop-token-aaaaaa';
    const tokenB = 'stop-token-bbbbbb';
    assert.equal(parseConsents([consent('c1', 'user-1', tokenA)]).ok, true);
    assert.equal(parseConsents([consent('c1', 'user-1', tokenA), consent('c2', 'user-1', tokenB)]).ok, false);
  });

  it('declares the ticket lookup by id and rejects a key on the secret', () => {
    assert.deepEqual(lookups.issuedTicketById.fields, ['id']);
    assert.equal(lookups.issuedTicketById.unique, true);
    assert.equal(declareLookup({ record: 'issuedTicket', fields: ['secret'], unique: true }).ok, false);
    assert.equal(declareLookup({ record: 'customers', fields: ['id'], unique: false }).ok, false);
    for (const lookup of Object.values(lookups)) {
      assert.equal(lookup.fields.includes('secret'), false);
      assert.equal(lookup.fields.includes('cardNumber'), false);
    }
  });

  it('keeps a shop delivery address on the order and still reads a ticket order', () => {
    const ticket = {
      id: 'order-1',
      userId: 'user-1',
      purpose: 'tickets',
      lines: [{ kind: 'ticket', partyId: 'party-1', offerName: 'Full', quantity: 1 }],
      traceId: 'trace-1',
      createdAt: '2026-11-10T12:00:00.000Z',
    };
    const shop = {
      ...ticket,
      purpose: 'shop',
      lines: [{ kind: 'shop', productId: 'hw', size: 'M', quantity: 1 }],
      delivery: { name: 'Ada Lovelace', line1: 'Rua A', city: 'Lisbon', postalCode: '1000-001', country: 'Portugal' },
    };
    const parsedTicket = parseOrder(ticket);
    const parsedShop = parseOrder(shop);
    assert.equal(parsedTicket.ok, true);
    assert.equal(parsedShop.ok, true);
    if (parsedTicket.ok) {
      assert.equal(parsedTicket.value.delivery, undefined);
    }
    if (parsedShop.ok) {
      assert.equal(parsedShop.value.delivery?.city, 'Lisbon');
    }
    assert.equal(parseOrder({ ...shop, delivery: { name: 'Ada' } }).ok, false);
    assert.equal(parseOrder({ ...ticket, cardNumber: '4242424242424242' }).ok, false);
  });

  it('reads a ticket with an owner and a ticket stored before owners existed', () => {
    const base = {
      id: 'ticket-1',
      partyId: 'party-1',
      traceId: 'trace-1',
      buyerId: 'user-1',
      secret: 'not-the-party',
      createdAt: '2026-11-10T12:00:00.000Z',
      validForEntry: true,
    };
    const older = parseIssuedTicket(base);
    assert.equal(older.ok, true);
    if (older.ok) {
      assert.equal(older.value.ownerName, undefined);
      assert.equal(older.value.ownerEmail, undefined);
    }
    const owned = parseIssuedTicket({ ...base, ownerName: 'Ada Lovelace', ownerEmail: 'ADA@example.com' });
    assert.equal(owned.ok, true);
    if (owned.ok) {
      assert.equal(owned.value.ownerName, 'Ada Lovelace');
      assert.equal(owned.value.ownerEmail, 'ada@example.com');
    }
    assert.equal(parseIssuedTicket({ ...base, ownerName: ' ' }).ok, false);
    const owners = parseTicketOwners([
      { fullName: 'Ada Lovelace', email: 'ada@example.com' },
      { fullName: 'Grace Hopper', email: 'grace@example.com' },
    ]);
    assert.equal(owners.ok, true);
    if (owners.ok) {
      assert.equal(owners.value.length, 2);
    }
    assert.equal(parseTicketOwners([]).ok, false);
    assert.equal(parseTicketOwners([{ fullName: 'Ada', email: 'not-an-email' }]).ok, false);
    assert.equal((schemas.issuedTicket as readonly string[]).includes('ownerName'), true);
    assert.equal((schemas.issuedTicket as readonly string[]).includes('ownerEmail'), true);
  });

  it('reads an old guest list as free at the door and rejects a broken price', () => {
    const stored = parseGuestList({
      id: 'list-1',
      partyId: 'party-1',
      name: 'Artists',
      createdAt: '2026-11-08T00:00:00.000Z',
      guests: [],
    });
    assert.equal(stored.ok, true);
    if (stored.ok) {
      assert.equal(stored.value.amount, 0);
      assert.equal(stored.value.channel, 'door');
      assert.equal(stored.value.locked, false);
      assert.equal(stored.value.capacity, undefined);
    }
    assert.equal(parseGuestList({ id: 'list-1', partyId: 'party-1', name: 'Artists', createdAt: '2026-11-08T00:00:00.000Z', guests: [], amount: -1 }).ok, false);
    assert.equal(
      parseGuestList({ id: 'list-1', partyId: 'party-1', name: 'Artists', createdAt: '2026-11-08T00:00:00.000Z', guests: [], channel: 'online' }).ok,
      false,
    );
    assert.equal(
      parseGuestList({
        id: 'list-1',
        partyId: 'party-1',
        name: 'Artists',
        createdAt: '2026-11-08T00:00:00.000Z',
        guests: [],
        amount: 0,
        channel: 'door',
        locked: true,
      }).ok,
      false,
    );
    const online = parseGuestList({
      id: 'list-1',
      partyId: 'party-1',
      name: 'Friends',
      createdAt: '2026-11-08T00:00:00.000Z',
      guests: [],
      amount: 0,
      channel: 'online',
      locked: false,
      capacity: 4,
    });
    assert.equal(online.ok, true);
    if (online.ok) {
      assert.equal(online.value.capacity, 4);
    }
    const locked = parseGuestList({
      id: 'list-dj',
      partyId: 'party-1',
      name: 'DJ',
      createdAt: '2026-11-08T00:00:00.000Z',
      guests: [],
      amount: 0,
      channel: 'door',
      locked: true,
    });
    assert.equal(locked.ok, true);
    const named = parseGuestList({
      id: 'list-1',
      partyId: 'party-1',
      name: 'Artists',
      createdAt: '2026-11-08T00:00:00.000Z',
      amount: 0,
      channel: 'door',
      locked: false,
      guests: [{ id: 'guest-1', name: 'Mina Souza', addedAt: '2026-11-08T00:00:00.000Z' }],
    });
    assert.equal(named.ok, true);
    if (named.ok) {
      assert.equal(named.value.guests[0]?.email, undefined);
      assert.equal(named.value.guests[0]?.observation, undefined);
    }
    const noted = parseGuestList({
      id: 'list-1',
      partyId: 'party-1',
      name: 'Artists',
      createdAt: '2026-11-08T00:00:00.000Z',
      amount: 0,
      channel: 'door',
      locked: false,
      guests: [{ id: 'guest-1', name: 'Mina Souza', addedAt: '2026-11-08T00:00:00.000Z', email: 'Mina@Example.com', observation: 'Arrives late' }],
    });
    assert.equal(noted.ok, true);
    if (noted.ok) {
      assert.equal(noted.value.guests[0]?.email, 'mina@example.com');
      assert.equal(noted.value.guests[0]?.observation, 'Arrives late');
    }
    assert.equal(
      parseGuestList({
        id: 'list-1',
        partyId: 'party-1',
        name: 'Artists',
        createdAt: '2026-11-08T00:00:00.000Z',
        amount: 0,
        channel: 'door',
        locked: false,
        guests: [{ id: 'guest-1', name: 'Mina Souza', addedAt: '2026-11-08T00:00:00.000Z', email: 'not-an-email' }],
      }).ok,
      false,
    );
  });

  it('rejects a reference to a missing id', () => {
    assert.equal(
      parseCalendarEntry(
        { id: 'cal-1', artistId: 'missing-artist', partyId: 'party-1' },
        { artistIds: ['artist-1'], partyIds: ['party-1'] },
      ).ok,
      false,
    );
  });
});

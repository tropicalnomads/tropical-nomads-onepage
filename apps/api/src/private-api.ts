import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avatarByteLimit, normalizeAccountEmail, socialAssetLimit, type VerifiedSignIn } from 'tropical-nomads-shared';
import { commitAccountErasure } from './account-erasure.ts';
import {
  loadAccounts,
  loadAvatar,
  loadProfile,
  loadPublishedEventIds,
  registerVerifiedAccount,
  saveAvatarKey,
  saveDefaultBillingAddress,
  saveProfileDetails,
  storeAvatarBytes,
  updateAccounts,
  type ProfileDetails,
} from './accounts.ts';
import {
  commitAddGuest,
  commitEnsureGuestLists,
  commitInvite,
  commitRemoveGuest,
  commitRevoke,
  commitUpdateGuest,
  commitGuestCheckIn,
  commitGuestList,
  commitScan,
  commitTicketCheckIn,
  loadCheckIns,
  loadDoorInvites,
  loadGuestLists,
  type CheckInCaller,
} from './check-in.ts';
import { commitPayment, commitPaymentMethod, loadTraces, type PaymentCaller, type PaymentDraft } from './payments.ts';
import { openSealed, sessionFromCookie } from './session-token.ts';
import { commitDeleteParty, commitPartyLineup, commitPartyPromo, commitPartyPublication, commitPartySave, loadAdminParties, type PartyLineupStage, type PartyOfferInput, type PartySaveInput } from './parties.ts';
import {
  commitCreateProduction,
  commitDuplicateProduction,
  commitImportOverview,
  commitImportWorkbook,
  commitProductionCommand,
  listProductions,
  readArtistBookingFile,
  readProduction,
  saveArtistBooking,
} from './production.ts';
import { listAdminOrders, listOwnOrders } from './order-views.ts';
import { placeShopOrder, readShopPurchase } from './shop-orders.ts';
import { markOrderPaid } from './shop-stock.ts';
import { createArtistProfile, harvestArtistPressKits, saveArtistPressKit, saveArtistProfile } from './artists.ts';
import {
  acceptDesignerInvite,
  addManualSocialPost,
  approveSocialArt,
  changeSocialReviewFeedback,
  generateSocialForProduction,
  importOverviewHistory,
  inviteDesigner,
  listDesignerInvites,
  listSocialDesigners,
  listSocialExtras,
  listSocialPosts,
  markSocialChannel,
  deleteSocialPost,
  moveSocialPost,
  markSocialPosted,
  readSocialArt,
  readSocialPost,
  requestSocialChanges,
  restoreSocialAsset,
  revokeDesigner,
  saveSocialExtra,
  saveSocialPost,
  syncLineupSocial,
  parseArtFormat,
  uploadSocialArt,
  afterProductionSocialSync,
} from './social.ts';
import { ensureSocialCalendarToken, rotateSocialCalendarToken } from './social-calendar.ts';
import { socialReminderRequest } from './social-reminders.ts';
import {
  approveContactLead,
  deleteTour,
  fillImportedContacts,
  importGoabaseWindow,
  readBookingsScene,
  rejectContactLead,
  saveContactLeads,
  saveFriendParty,
  saveImportedContact,
  saveOursNote,
  savePitchNote,
  saveTour,
  setPitch,
  type ContactInput,
  type ContactLeadInput,
  type FriendInput,
  type NoteInput,
  type TourInput,
} from './bookings.ts';
import { saveVenue } from './venues.ts';
import { loadCatalogImages, loadShopProducts } from './s3-load.ts';
import { notifyTicketHolders } from './ticket-mail.ts';
import { listBookingMail, sendBookingMail } from './booking-mail.ts';
import { commitTicket, loadCheckInPartyIds, loadIssuedTickets, loadOrders, loadPartyTitles, loadTicketCatalog } from './tickets.ts';

export interface PrivateResponse {
  status: 200 | 400 | 401;
  body: { ok: boolean; result?: unknown; error?: string };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, label: string): string {
  if (typeof value !== 'string') {
    throw new Error(`${label} was not accepted`);
  }
  return value;
}

function requireSubject(sessionSub: string | undefined, subject: string, required: boolean): void {
  if (required && sessionSub !== subject) {
    throw new Error('request was not accepted');
  }
  if (sessionSub !== undefined && sessionSub !== subject) {
    throw new Error('request was not accepted');
  }
}

function userCaller(value: unknown, sessionSub: string): PaymentCaller {
  if (!isRecord(value) || value.role !== 'user' || value.actorId !== sessionSub) {
    throw new Error('request was not accepted');
  }
  return { role: 'user', actorId: sessionSub };
}

function adminCaller(value: unknown, sessionSub: string): { role: 'admin'; actorId: string } {
  if (!isRecord(value) || value.role !== 'admin' || value.actorId !== sessionSub) {
    throw new Error('request was not accepted');
  }
  return { role: 'admin', actorId: sessionSub };
}

async function socialCaller(sessionSub: string): Promise<{ role: 'admin' | 'designer'; actorId: string }> {
  const profile = await loadProfile(sessionSub);
  if (!profile || profile.status !== 'active' || (profile.role !== 'admin' && profile.role !== 'designer')) {
    throw new Error('social is not allowed');
  }
  return { role: profile.role, actorId: sessionSub };
}

function offerField(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return '';
}

async function partyInput(value: unknown): Promise<PartySaveInput> {
  if (!isRecord(value) || !Array.isArray(value.offers)) {
    throw new Error('event was not saved');
  }
  const offers: PartyOfferInput[] = value.offers.map((offer) => {
    if (!isRecord(offer)) {
      throw new Error('event was not saved');
    }
    return {
      name: offerField(offer.name),
      amount: offerField(offer.amount),
      capacity: offerField(offer.capacity),
      ticket: offerField(offer.ticket),
      endsAt: offerField(offer.endsAt),
    };
  });
  const imageAction = value.imageAction === 'replace' || value.imageAction === 'remove' || value.imageAction === 'keep' ? value.imageAction : 'keep';
  const imageBase64 = typeof value.imageBase64 === 'string' ? value.imageBase64 : '';
  const guestLists = guestListInputs(value.guestLists);
  return {
    ...(typeof value.id === 'string' && value.id !== '' ? { id: value.id } : {}),
    title: text(value.title, 'event'),
    dateStart: text(value.dateStart, 'event'),
    dateEnd: typeof value.dateEnd === 'string' ? value.dateEnd : '',
    timezone: typeof value.timezone === 'string' ? value.timezone : '',
    venueId: text(value.venueId, 'event'),
    description: typeof value.description === 'string' ? value.description : '',
    imageUrl: typeof value.imageUrl === 'string' ? value.imageUrl : '',
    imageAction: imageBase64 !== '' ? 'replace' : imageAction,
    ...(imageBase64 === '' ? {} : { imageBytes: (await loadCatalogImages()).decodeCatalogImage(imageBase64) }),
    artists: typeof value.artists === 'string' ? value.artists : '',
    ...(typeof value.headliners === 'string' ? { headliners: value.headliners } : {}),
    offers,
    ...(guestLists === undefined ? {} : { guestLists }),
    publish: value.publish === true,
    unpublish: value.unpublish === true,
  };
}

function guestListInputs(value: unknown): PartySaveInput['guestLists'] {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value)) {
    throw new Error('event was not saved');
  }
  return value.map((item) => {
    if (!isRecord(item)) {
      throw new Error('event was not saved');
    }
    return {
      id: typeof item.id === 'string' ? item.id : '',
      name: typeof item.name === 'string' ? item.name : '',
      amount: offerField(item.amount),
      channel: typeof item.channel === 'string' ? item.channel : '',
      capacity: offerField(item.capacity),
    };
  });
}

function guestParticipants(list: { guests: readonly { id: string; name: string; email?: string; observation?: string }[] }) {
  return list.guests.map((guest) => ({
    id: guest.id,
    name: guest.name,
    email: guest.email ?? '',
    observation: guest.observation ?? '',
  }));
}

function staffCaller(value: unknown, sessionSub: string): CheckInCaller {
  if (!isRecord(value) || value.actorId !== sessionSub || (value.role !== 'admin' && value.role !== 'door')) {
    throw new Error('request was not accepted');
  }
  return { role: value.role, actorId: sessionSub };
}

function profileDetails(value: unknown): ProfileDetails {
  if (!isRecord(value) || typeof value.givenName !== 'string' || typeof value.familyName !== 'string') {
    throw new Error('profile was not saved');
  }
  const details: ProfileDetails = { givenName: value.givenName, familyName: value.familyName };
  for (const key of ['displayName', 'phone', 'city', 'region', 'postalCode', 'country'] as const) {
    const field = value[key];
    if (typeof field === 'string' && field !== '') {
      details[key] = field;
    }
  }
  return details;
}

const avatarBase64Limit = 4 * Math.ceil(avatarByteLimit / 3);

function avatarBytes(value: unknown): Uint8Array | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'string' && value.length > avatarBase64Limit) {
    throw new Error('avatar is too large');
  }
  if (typeof value !== 'string') {
    throw new Error('avatar is not an image');
  }
  return new Uint8Array(Buffer.from(value, 'base64'));
}

async function saveProfile(sub: string, input: unknown): Promise<void> {
  if (!isRecord(input)) {
    throw new Error('profile was not saved');
  }
  const details = profileDetails(input.details);
  const bytes = avatarBytes(input.avatarBase64);
  const now = new Date().toISOString();
  const key = bytes ? await storeAvatarBytes(bytes) : undefined;
  await updateAccounts((current) => {
    const withDetails = saveProfileDetails(current, sub, details, now);
    return key ? saveAvatarKey(withDetails, sub, key, now) : withDetails;
  });
}

async function establish(input: unknown): Promise<string> {
  if (!isRecord(input) || !isRecord(input.signIn)) {
    throw new Error('account was not saved');
  }
  const signIn = input.signIn;
  if (typeof signIn.sub !== 'string' || typeof signIn.email !== 'string') {
    throw new Error('account was not saved');
  }
  const env = isRecord(input.env) && typeof input.env.INITIAL_ADMIN_SUB === 'string' ? { INITIAL_ADMIN_SUB: input.env.INITIAL_ADMIN_SUB } : {};
  const eventIds = await loadPublishedEventIds();
  const now = new Date().toISOString();
  const email = normalizeAccountEmail(signIn.email);
  let sub = '';
  await updateAccounts((current) => {
    const next = registerVerifiedAccount(current, signIn as unknown as VerifiedSignIn, eventIds, now, env);
    const profile = next.profiles.find((item) => item.sub === signIn.sub || normalizeAccountEmail(item.email) === email);
    sub = profile?.sub ?? '';
    if (sub === '') {
      throw new Error('account was not saved');
    }
    return next;
  });
  if (typeof input.invite === 'string' && input.invite.trim() !== '') {
    await acceptDesignerInvite(input.invite.trim(), sub);
  }
  return sub;
}

function overviewInstagramCsv(): string {
  const here = typeof import.meta.dirname === 'string' ? import.meta.dirname : dirname(fileURLToPath(import.meta.url));
  return readFileSync(join(here, '../../../scripts/data/overview-instagram-2026.csv'), 'utf8');
}

async function snapshot(): Promise<unknown> {
  const catalog = await loadTicketCatalog();
  const [accounts, tickets, orders, invites, guestLists, checkIns, traces] = await Promise.all([
    loadAccounts(),
    loadIssuedTickets(),
    loadOrders(),
    loadDoorInvites(),
    loadGuestLists(),
    loadCheckIns(),
    loadTraces(),
  ]);
  return {
    accounts,
    tickets,
    orders,
    invites,
    guestLists,
    checkIns,
    traces,
    ...catalog,
  };
}

async function runAction(action: string, input: unknown, sessionSub: string | undefined): Promise<unknown> {
  switch (action) {
    case 'snapshot':
      return snapshot();
    case 'session-profile': {
      const sub = requireSignedIn(sessionSub);
      return (await loadProfile(sub)) ?? null;
    }
    case 'accounts':
      return loadAccounts();
    case 'establish':
      return establish(input);
    case 'delete-account': {
      const sub = requireSignedIn(sessionSub);
      await commitAccountErasure(sub, new Date().toISOString());
      return { deleted: true };
    }
    case 'save-profile': {
      if (!isRecord(input)) {
        throw new Error('profile was not saved');
      }
      const sub = text(input.sub, 'profile');
      requireSubject(sessionSub, sub, input.requireSession === true);
      await saveProfile(sub, input);
      return { saved: true };
    }
    case 'save-avatar': {
      if (!isRecord(input)) {
        throw new Error('avatar is not an image');
      }
      const sub = text(input.sub, 'avatar');
      requireSubject(sessionSub, sub, true);
      const bytes = avatarBytes(input.avatarBase64);
      if (!bytes) {
        throw new Error('avatar is not an image');
      }
      const key = await storeAvatarBytes(bytes);
      await updateAccounts((current) => saveAvatarKey(current, sub, key, new Date().toISOString()));
      return { saved: true };
    }
    case 'save-billing': {
      if (!isRecord(input)) {
        throw new Error('billing address was not saved');
      }
      const sub = text(input.sub, 'billing');
      requireSubject(sessionSub, sub, true);
      await updateAccounts((current) => saveDefaultBillingAddress(current, sub, input.address, new Date().toISOString()));
      return { saved: true };
    }
    case 'save-method': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('payment method is not a method');
      }
      await commitPaymentMethod(userCaller(input.caller, sub), sub, input.method);
      return { saved: true };
    }
    case 'pay': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || (input.purpose !== 'tickets' && input.purpose !== 'shop')) {
        throw new Error('payment is not allowed');
      }
      const draft = paymentDraft(input.input, sub);
      return commitPayment(input.purpose, draft, userCaller(input.caller, sub));
    }
    case 'place-shop-order': {
      return placeShopOrder(readShopPurchase(input), sessionSub);
    }
    case 'own-orders':
      return listOwnOrders(sessionSub);
    case 'admin-orders':
      return listAdminOrders(sessionSub);
    case 'mark-order-paid': {
      const orderId = isRecord(input) && typeof input.orderId === 'string' ? input.orderId : '';
      return markOrderPaid(sessionSub, orderId);
    }
    case 'save-shop-product': {
      const shop = await loadShopProducts();
      const actorId = await shop.requireShopAdmin(sessionSub);
      return shop.saveShopProduct(shop.readShopProductDraft(input), actorId);
    }
    case 'admin-shop-orders': {
      const shop = await loadShopProducts();
      await shop.requireShopAdmin(sessionSub);
      return shop.listShopOrders();
    }
    case 'admin-shop-products': {
      const shop = await loadShopProducts();
      await shop.requireShopAdmin(sessionSub);
      return shop.listAdminShopProducts();
    }
    case 'admin-shop-product': {
      const shop = await loadShopProducts();
      await shop.requireShopAdmin(sessionSub);
      if (!isRecord(input) || typeof input.id !== 'string') {
        throw new Error('products are unavailable');
      }
      return (await shop.readAdminShopProduct(input.id)) ?? null;
    }
    case 'delete-shop-product': {
      const shop = await loadShopProducts();
      await shop.requireShopAdmin(sessionSub);
      if (!isRecord(input) || typeof input.id !== 'string') {
        throw new Error('product was not deleted');
      }
      return shop.deleteShopProduct(input.id);
    }
    case 'issue-ticket': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || !isRecord(input.input)) {
        throw new Error('ticket was not issued');
      }
      const partyId = text(input.input.partyId, 'ticket');
      const offerName = text(input.input.offerName, 'ticket');
      const tickets = await commitTicket({ partyId, offerName, owners: input.input.owners }, userCaller(input.caller, sub));
      const profile = (await loadAccounts()).profiles.find((item) => item.sub === sub);
      const titles = await loadPartyTitles();
      const unsent = await notifyTicketHolders({
        tickets,
        title: titles.get(partyId.trim()) ?? partyId.trim(),
        offerName,
        language: profile?.locale === 'pt' ? 'pt' : 'en',
      });
      return { tickets, unsent };
    }
    case 'scan': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('check-in is not allowed');
      }
      return commitScan(staffCaller(input.caller, sub), text(input.partyId, 'check-in'), input.payload, await loadCheckInPartyIds(), new Date().toISOString());
    }
    case 'check-in-ticket': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('check-in is not allowed');
      }
      return commitTicketCheckIn(
        staffCaller(input.caller, sub),
        text(input.partyId, 'check-in'),
        text(input.ticketId, 'check-in'),
        await loadCheckInPartyIds(),
        new Date().toISOString(),
      );
    }
    case 'check-in-guest': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('check-in is not allowed');
      }
      return commitGuestCheckIn(
        staffCaller(input.caller, sub),
        text(input.partyId, 'check-in'),
        text(input.guestId, 'check-in'),
        await loadCheckInPartyIds(),
        new Date().toISOString(),
      );
    }
    case 'guest-lists': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('guest list was not stored');
      }
      const caller = staffCaller(input.caller, sub);
      const partyId = text(input.partyId, 'guest list');
      if (caller.role === 'door') {
        const invites = await loadDoorInvites();
        const allowed = invites.some((invite) => !invite.revoked && invite.userId === caller.actorId && invite.partyIds.includes(partyId));
        if (!allowed) {
          throw new Error('check-in is not allowed');
        }
      }
      return (await loadGuestLists()).filter((list) => list.partyId === partyId);
    }
    case 'ensure-guest-lists': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('guest list was not stored');
      }
      const caller = staffCaller(input.caller, sub);
      const partyId = text(input.partyId, 'guest list');
      if (caller.role === 'door') {
        const invites = await loadDoorInvites();
        const allowed = invites.some((invite) => !invite.revoked && invite.userId === caller.actorId && invite.partyIds.includes(partyId));
        if (!allowed) {
          throw new Error('check-in is not allowed');
        }
      }
      return commitEnsureGuestLists(partyId, new Date().toISOString());
    }
    case 'create-guest-list': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('guest list was not stored');
      }
      const caller = staffCaller(input.caller, sub);
      if (caller.role !== 'admin') {
        throw new Error('check-in is not allowed');
      }
      await commitGuestList(caller, text(input.partyId, 'guest list'), text(input.name, 'guest list'), await loadPublishedEventIds(), new Date().toISOString());
      return { saved: true };
    }
    case 'add-guest': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('guest was not stored');
      }
      const caller = staffCaller(input.caller, sub);
      if (caller.role !== 'admin') {
        throw new Error('check-in is not allowed');
      }
      const added = await commitAddGuest(caller, text(input.listId, 'guest'), text(input.name, 'guest'), new Date().toISOString(), {
        ...(typeof input.email === 'string' ? { email: input.email } : {}),
        ...(typeof input.observation === 'string' ? { observation: input.observation } : {}),
      });
      return { participants: guestParticipants(added) };
    }
    case 'update-guest': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('guest was not stored');
      }
      const caller = staffCaller(input.caller, sub);
      if (caller.role !== 'admin') {
        throw new Error('check-in is not allowed');
      }
      const updated = await commitUpdateGuest(caller, text(input.listId, 'guest'), text(input.guestId, 'guest'), {
        name: text(input.name, 'guest'),
        ...(typeof input.email === 'string' ? { email: input.email } : {}),
        ...(typeof input.observation === 'string' ? { observation: input.observation } : {}),
      });
      return { participants: guestParticipants(updated) };
    }
    case 'remove-guest': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('guest was not stored');
      }
      const caller = staffCaller(input.caller, sub);
      if (caller.role !== 'admin') {
        throw new Error('check-in is not allowed');
      }
      const removed = await commitRemoveGuest(caller, text(input.listId, 'guest'), text(input.guestId, 'guest'));
      return { participants: guestParticipants(removed) };
    }
    case 'invite-door': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || !Array.isArray(input.partyIds)) {
        throw new Error('invite was not stored');
      }
      const caller = adminCaller(input.caller, sub);
      const partyIds = input.partyIds.filter((partyId): partyId is string => typeof partyId === 'string');
      const invite = await commitInvite(caller, text(input.email, 'invite'), partyIds, await loadPublishedEventIds(), new Date().toISOString());
      return { id: invite.id, email: invite.email, partyIds: invite.partyIds, revoked: invite.revoked };
    }
    case 'revoke-door': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('invite was not stored');
      }
      const caller = adminCaller(input.caller, sub);
      const invite = await commitRevoke(caller, text(input.inviteId, 'invite'), new Date().toISOString());
      return { id: invite.id, email: invite.email, partyIds: invite.partyIds, revoked: invite.revoked };
    }
    case 'admin-parties': {
      const sub = requireSignedIn(sessionSub);
      adminCaller(isRecord(input) ? input.caller : undefined, sub);
      const profile = await loadProfile(sub);
      if (!profile || profile.status !== 'active' || profile.role !== 'admin') {
        throw new Error('party is not allowed');
      }
      return loadAdminParties();
    }
    case 'save-party': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('event was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return commitPartySave(await partyInput(input.party), await loadAccounts(), caller);
    }
    case 'publish-party-lineup': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || !Array.isArray(input.stages) || !Array.isArray(input.cardArtists)) {
        throw new Error('event was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      const stages = input.stages.flatMap((stage) => {
        if (!isRecord(stage) || typeof stage.name !== 'string' || !Array.isArray(stage.artists)) {
          return [];
        }
        return [{
          name: stage.name,
          genres: Array.isArray(stage.genres) ? stage.genres.filter((genre): genre is string => typeof genre === 'string') : [],
          artists: stage.artists.flatMap((artist) => {
            if (!isRecord(artist) || typeof artist.name !== 'string') {
              return [];
            }
            return [{
              name: artist.name,
              ...(typeof artist.countryFlag === 'string' ? { countryFlag: artist.countryFlag } : {}),
              ...(typeof artist.startsAt === 'string' ? { startsAt: artist.startsAt } : {}),
            }];
          }),
        } satisfies PartyLineupStage];
      });
      return commitPartyLineup(
        text(input.id, 'event'),
        stages,
        input.cardArtists.filter((name): name is string => typeof name === 'string'),
        await loadAccounts(),
        caller,
      );
    }
    case 'publish-party':
    case 'unpublish-party': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('event was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return commitPartyPublication(text(input.id, 'event'), action === 'publish-party' ? 'published' : 'draft', await loadAccounts(), caller);
    }
    case 'delete-party': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('event was not deleted');
      }
      const caller = adminCaller(input.caller, sub);
      await commitDeleteParty(caller, text(input.id, 'event'), await loadAccounts());
      return { deleted: true };
    }
    case 'create-artist':
    case 'save-artist': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('artist was not saved');
      }
      adminCaller(input.caller, sub);
      if (action === 'create-artist') {
        const profile = await loadProfile(sub);
        if (profile?.role !== 'admin' || profile.status !== 'active') {
          throw new Error('artist was not saved');
        }
        return createArtistProfile(input.artist);
      }
      return saveArtistProfile(input.artist);
    }
    case 'save-venue': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('venue was not saved');
      }
      adminCaller(input.caller, sub);
      return saveVenue(input.venue);
    }
    case 'list-productions': {
      const sub = requireSignedIn(sessionSub);
      const caller = adminCaller(isRecord(input) ? input.caller : undefined, sub);
      return listProductions(caller);
    }
    case 'read-production': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('production was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return readProduction(caller, text(input.id, 'production'));
    }
    case 'create-production': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || !isRecord(input.production)) {
        throw new Error('production was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      const production = input.production;
      const currency = production.currency === 'GBP' ? 'GBP' : 'EUR';
      const brand = production.brand === 'tropical-nomads' || production.brand === 'other' ? production.brand : 'tropical-groove';
      return commitCreateProduction(caller, {
        title: text(production.title, 'production'),
        dateStart: text(production.dateStart, 'production'),
        city: typeof production.city === 'string' ? production.city : '',
        venueName: typeof production.venueName === 'string' ? production.venueName : '',
        currency,
        brand,
        ...(typeof production.partyId === 'string' ? { partyId: production.partyId } : {}),
      }).then(async (created) => {
        await afterProductionSocialSync(caller, created, undefined);
        return created;
      });
    }
    case 'change-production': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') {
        throw new Error('production was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      const previous = await readProduction(caller, text(input.id, 'production'));
      const saved = await commitProductionCommand(caller, text(input.id, 'production'), input.version, input.command);
      await afterProductionSocialSync(caller, saved, previous.dateStart);
      return saved;
    }
    case 'save-artist-booking': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('production was not saved');
      const caller = adminCaller(input.caller, sub);
      await saveArtistBooking(caller, text(input.id, 'production'), input.version, input.change);
      return { ok: true };
    }
    case 'read-artist-booking-file': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('production was not found');
      const caller = adminCaller(input.caller, sub);
      return (await readArtistBookingFile(caller, text(input.id, 'production'), text(input.fileId, 'file'))) ?? null;
    }
    case 'duplicate-production': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('production was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      const created = await commitDuplicateProduction(caller, text(input.id, 'production'));
      await afterProductionSocialSync(caller, created, undefined);
      return created;
    }
    case 'import-productions': {
      const sub = requireSignedIn(sessionSub);
      const caller = adminCaller(isRecord(input) ? input.caller : undefined, sub);
      return commitImportOverview(caller);
    }
    case 'read-bookings': {
      const sub = requireSignedIn(sessionSub);
      const caller = adminCaller(isRecord(input) ? input.caller : undefined, sub);
      return readBookingsScene(caller);
    }
    case 'list-booking-mail': {
      const sub = requireSignedIn(sessionSub);
      return listBookingMail(sub);
    }
    case 'send-booking-mail': {
      const sub = requireSignedIn(sessionSub);
      return sendBookingMail(sub, input);
    }
    case 'save-friend-party': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number' || !isRecord(input.party)) {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return saveFriendParty(caller, input.version, friendInput(input.party));
    }
    case 'save-ours-note': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number' || !isRecord(input.note)) {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return saveOursNote(caller, input.version, noteInput(input.note));
    }
    case 'save-imported-contact': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number' || !isRecord(input.note)) {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return saveImportedContact(caller, input.version, text(input.id, 'bookings'), contactInput(input.note));
    }
    case 'save-tour': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number' || !isRecord(input.tour)) {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return saveTour(caller, input.version, tourInput(input.tour));
    }
    case 'delete-tour': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return deleteTour(caller, input.version, text(input.id, 'bookings'));
    }
    case 'set-pitch': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return setPitch(caller, input.version, text(input.tourId, 'bookings'), text(input.scenePartyId, 'bookings'), text(input.status, 'bookings'));
    }
    case 'save-pitch-note': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return savePitchNote(caller, input.version, text(input.tourId, 'bookings'), text(input.scenePartyId, 'bookings'), typeof input.note === 'string' ? input.note : '');
    }
    case 'import-goabase': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return importGoabaseWindow(caller, input.version, text(input.from, 'bookings'), text(input.to, 'bookings'));
    }
    case 'fill-imported-contacts': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return fillImportedContacts(caller, input.version, undefined, undefined, undefined, typeof input.afterId === 'string' ? input.afterId : '');
    }
    case 'save-contact-leads': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number' || !Array.isArray(input.leads)) {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return saveContactLeads(caller, input.version, input.leads.map(contactLeadInput));
    }
    case 'approve-contact-lead': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return approveContactLead(caller, input.version, text(input.id, 'bookings'));
    }
    case 'reject-contact-lead': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') {
        throw new Error('bookings was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return rejectContactLead(caller, input.version, text(input.id, 'bookings'));
    }
    case 'import-workbook': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) {
        throw new Error('production was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return commitImportWorkbook(caller, text(input.csv, 'production'));
    }
    case 'avatar': {
      const sub = requireSignedIn(sessionSub);
      const profile = await loadProfile(sub);
      const bytes = profile?.status === 'active' && profile.avatarKey ? await loadAvatar(profile.avatarKey) : undefined;
      return { bytes: bytes ? Buffer.from(bytes).toString('base64') : null, key: profile?.avatarKey ?? null };
    }
    case 'read-social-calendar': {
      const caller = await socialCaller(requireSignedIn(sessionSub));
      return { token: await ensureSocialCalendarToken(caller) };
    }
    case 'rotate-social-calendar': {
      const caller = await socialCaller(requireSignedIn(sessionSub));
      return { token: await rotateSocialCalendarToken(caller) };
    }
    case 'social-post-reminder': {
      const caller = await socialCaller(requireSignedIn(sessionSub));
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      try {
        return await socialReminderRequest(caller.actorId, input);
      } catch {
        throw new Error('social reminders are unavailable');
      }
    }
    case 'list-social': {
      const sub = requireSignedIn(sessionSub);
      const partyIds = isRecord(input) && Array.isArray(input.partyIds)
        ? input.partyIds.filter((partyId): partyId is string => typeof partyId === 'string' && partyId.trim() !== '')
        : undefined;
      const productionId = isRecord(input) && typeof input.productionId === 'string' ? input.productionId : undefined;
      return listSocialPosts(await socialCaller(sub), undefined, partyIds, productionId);
    }
    case 'list-social-designers': {
      return listSocialDesigners(await socialCaller(requireSignedIn(sessionSub)));
    }
    case 'read-social-post': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      return readSocialPost(await socialCaller(sub), text(input.id, 'social'));
    }
    case 'generate-social': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      const caller = adminCaller(input.caller, sub);
      return generateSocialForProduction(caller, text(input.productionId, 'social'), text(input.today, 'social'), input.shellOnly === true);
    }
    case 'save-social-default-designer': {
      const caller = await socialCaller(requireSignedIn(sessionSub));
      if (caller.role !== 'admin' || !isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      return commitProductionCommand(caller, text(input.productionId, 'social'), input.version,
        { type: 'set-social-default-designer', designer: input.designer });
    }
    case 'save-social-post': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      return saveSocialPost(await socialCaller(sub), input.version, input.post);
    }
    case 'move-social-post': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      return moveSocialPost(await socialCaller(sub), text(input.id, 'social'), input.version, text(input.scheduledOn, 'social'));
    }
    case 'delete-social-post': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      await deleteSocialPost(await socialCaller(sub), text(input.id, 'social'), input.version);
      return { ok: true };
    }
    case 'add-social-post': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      return addManualSocialPost(adminCaller(input.caller, sub), input.post);
    }
    case 'list-social-extras': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      return listSocialExtras(await socialCaller(sub), text(input.partyId, 'social'));
    }
    case 'save-social-extra': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      return saveSocialExtra(adminCaller(input.caller, sub), input.extra);
    }
    case 'upload-social-art': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.base64 !== 'string') throw new Error('social was not saved');
      if (input.base64.length > 4 * Math.ceil(socialAssetLimit / 3)) throw new Error('payload is too large');
      return uploadSocialArt(
        await socialCaller(sub),
        text(input.postId, 'social'),
        new Uint8Array(Buffer.from(input.base64, 'base64')),
        undefined,
        parseArtFormat(input.format),
      );
    }
    case 'read-social-art': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      const art = await readSocialArt(await socialCaller(sub), text(input.assetId, 'social'));
      return { contentType: art.contentType, bytes: Buffer.from(art.bytes).toString('base64') };
    }
    case 'approve-social-art': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      const reviewed = typeof input.storyAssetId === 'string' && typeof input.motionAssetId === 'string'
        ? { storyId: input.storyAssetId, motionId: input.motionAssetId }
        : undefined;
      return approveSocialArt(adminCaller(input.caller, sub), text(input.postId, 'social'), text(input.assetId, 'social'), input.version, undefined, reviewed);
    }
    case 'request-social-changes': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      return requestSocialChanges(await socialCaller(sub), text(input.postId, 'social'), text(input.note, 'social'), input.version);
    }
    case 'change-social-review-feedback': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      const change = input.intent === 'edit' ? { type: 'edit' as const, text: text(input.note, 'social') }
        : input.intent === 'delete' ? { type: 'delete' as const } : undefined;
      if (!change) throw new Error('social was not saved');
      return changeSocialReviewFeedback(await socialCaller(sub), text(input.postId, 'social'), input.version, text(input.feedbackId, 'social'), change);
    }
    case 'mark-social-channel': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      return markSocialChannel(
        adminCaller(input.caller, sub),
        text(input.postId, 'social'),
        input.version,
        text(input.channel, 'social'),
        text(input.status, 'social'),
        typeof input.liveUrl === 'string' ? input.liveUrl : '',
      );
    }
    case 'mark-social-posted': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      return markSocialPosted(adminCaller(input.caller, sub), text(input.postId, 'social'), input.version, typeof input.liveUrl === 'string' ? input.liveUrl : '');
    }
    case 'restore-social-asset': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || typeof input.version !== 'number') throw new Error('social was not saved');
      return restoreSocialAsset(adminCaller(input.caller, sub), text(input.postId, 'social'), text(input.assetId, 'social'), input.version);
    }
    case 'invite-designer': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || !Array.isArray(input.partyIds)) throw new Error('social was not saved');
      return inviteDesigner(adminCaller(input.caller, sub), {
        ...(typeof input.email === 'string' ? { email: input.email } : {}),
        ...(typeof input.userId === 'string' ? { userId: input.userId } : {}),
        partyIds: input.partyIds.filter((partyId): partyId is string => typeof partyId === 'string'),
        confirmDoor: input.confirmDoor === true,
      });
    }
    case 'revoke-designer': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      return revokeDesigner(adminCaller(input.caller, sub), text(input.inviteId, 'social'));
    }
    case 'list-designer-invites': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      return listDesignerInvites(adminCaller(input.caller, sub), text(input.partyId, 'social'));
    }
    case 'accept-designer-invite': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      return acceptDesignerInvite(text(input.token, 'social'), sub, undefined, input.confirmDoor === true);
    }
    case 'sync-social-lineup': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input)) throw new Error('social was not saved');
      return syncLineupSocial(adminCaller(input.caller, sub), text(input.productionId, 'social'), text(input.today, 'social'));
    }
    case 'import-social-history': {
      const sub = requireSignedIn(sessionSub);
      const caller = adminCaller(isRecord(input) ? input.caller : undefined, sub);
      const productions = await listProductions(caller);
      return importOverviewHistory(caller, overviewInstagramCsv(), productions);
    }
    case 'save-party-promo': {
      const sub = requireSignedIn(sessionSub);
      if (!isRecord(input) || !isRecord(input.links)) {
        throw new Error('event was not saved');
      }
      const caller = adminCaller(input.caller, sub);
      return commitPartyPromo(caller, text(input.id, 'event'), input.links);
    }
    case 'harvest-presskits': {
      const sub = requireSignedIn(sessionSub);
      adminCaller(isRecord(input) ? input.caller : undefined, sub);
      return harvestArtistPressKits();
    }
    case 'save-artist-press-kit': {
      const caller = await socialCaller(requireSignedIn(sessionSub));
      if (caller.role !== 'admin' || !isRecord(input)) throw new Error('artist was not saved');
      await saveArtistPressKit(text(input.artistId, 'artist'), text(input.pressKit, 'artist'));
      return { saved: true };
    }
    default:
      throw new Error('request was not accepted');
  }
}

function requireSignedIn(sessionSub: string | undefined): string {
  if (!sessionSub) {
    throw new Error('request was not accepted');
  }
  return sessionSub;
}

function optionalText(record: Record<string, unknown>, key: string): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(record, key) || record[key] === undefined) {
    return undefined;
  }
  return text(record[key], 'bookings');
}

function friendInput(value: Record<string, unknown>): FriendInput {
  const id = optionalText(value, 'id');
  return {
    ...(id === undefined ? {} : { id }),
    title: text(value.title, 'bookings'),
    startsOn: text(value.startsOn, 'bookings'),
    endsOn: text(value.endsOn, 'bookings'),
    city: text(value.city, 'bookings'),
    country: text(value.country, 'bookings'),
    isoCountry: text(value.isoCountry, 'bookings'),
    ...(optionalText(value, 'organizer') === undefined ? {} : { organizer: optionalText(value, 'organizer') }),
    ...(optionalText(value, 'sourceUrl') === undefined ? {} : { sourceUrl: optionalText(value, 'sourceUrl') }),
    ...(optionalText(value, 'contactName') === undefined ? {} : { contactName: optionalText(value, 'contactName') }),
    ...(optionalText(value, 'email') === undefined ? {} : { email: optionalText(value, 'email') }),
    ...(optionalText(value, 'instagram') === undefined ? {} : { instagram: optionalText(value, 'instagram') }),
    ...(optionalText(value, 'note') === undefined ? {} : { note: optionalText(value, 'note') }),
  };
}

function contactLeadInput(value: unknown): ContactLeadInput {
  if (!isRecord(value)) {
    throw new Error('bookings was not saved');
  }
  return {
    partyId: text(value.partyId, 'bookings'),
    sourceUrl: text(value.sourceUrl, 'bookings'),
    ...(optionalText(value, 'email') === undefined ? {} : { email: optionalText(value, 'email') }),
    ...(optionalText(value, 'instagram') === undefined ? {} : { instagram: optionalText(value, 'instagram') }),
  };
}

function contactInput(value: Record<string, unknown>): ContactInput {
  const website = optionalText(value, 'website');
  return {
    ...(optionalText(value, 'contactName') === undefined ? {} : { contactName: optionalText(value, 'contactName') }),
    ...(optionalText(value, 'email') === undefined ? {} : { email: optionalText(value, 'email') }),
    ...(optionalText(value, 'instagram') === undefined ? {} : { instagram: optionalText(value, 'instagram') }),
    ...(website === undefined ? {} : { website }),
    ...(optionalText(value, 'note') === undefined ? {} : { note: optionalText(value, 'note') }),
  };
}

function noteInput(value: Record<string, unknown>): NoteInput {
  return {
    catalogPartyId: text(value.catalogPartyId, 'bookings'),
    ...(optionalText(value, 'contactName') === undefined ? {} : { contactName: optionalText(value, 'contactName') }),
    ...(optionalText(value, 'email') === undefined ? {} : { email: optionalText(value, 'email') }),
    ...(optionalText(value, 'instagram') === undefined ? {} : { instagram: optionalText(value, 'instagram') }),
    ...(optionalText(value, 'note') === undefined ? {} : { note: optionalText(value, 'note') }),
  };
}

function tourInput(value: Record<string, unknown>): TourInput {
  const id = optionalText(value, 'id');
  return {
    ...(id === undefined ? {} : { id }),
    artistId: text(value.artistId, 'bookings'),
    startsOn: text(value.startsOn, 'bookings'),
    endsOn: text(value.endsOn, 'bookings'),
    precision: text(value.precision, 'bookings'),
    availability: text(value.availability, 'bookings'),
    ...(optionalText(value, 'note') === undefined ? {} : { note: optionalText(value, 'note') }),
  };
}

function paymentDraft(value: unknown, userId: string): PaymentDraft {
  if (!isRecord(value) || typeof value.amount !== 'number' || typeof value.currency !== 'string' || typeof value.reference !== 'string') {
    throw new Error('payment is not allowed');
  }
  return {
    userId,
    amount: value.amount,
    currency: value.currency,
    reference: value.reference,
    ...(typeof value.status === 'string' && value.status !== '' ? { status: value.status } : {}),
  };
}

export async function handlePrivate(body: unknown, cookieHeader: string | undefined): Promise<PrivateResponse> {
  const token = isRecord(body) && typeof body.token === 'string' ? body.token : undefined;
  const sealed = openSealed(token);
  if (!isRecord(sealed) || typeof sealed.action !== 'string') {
    return { status: 401, body: { ok: false, error: 'request was not accepted' } };
  }
  try {
    const result = await runAction(sealed.action, sealed.input, sessionFromCookie(cookieHeader));
    return { status: 200, body: { ok: true, result } };
  } catch (error) {
    const message = error instanceof Error && error.message.trim() !== '' ? error.message : 'request failed';
    return { status: 400, body: { ok: false, error: message } };
  }
}

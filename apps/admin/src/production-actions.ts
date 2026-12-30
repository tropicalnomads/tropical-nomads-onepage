'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  costCategories,
  debriefTones,
  moneyChannels,
  parseMoneyToCents,
  productionBrands,
  productionCurrencies,
  productionMarks,
  logisticsKinds,
  planShowLinks,
  productionStatuses,
  scenarioKinds,
  taskStatuses,
  type NamedParty,
  type Production,
  type ProductionBrand,
  type ProductionCurrency,
} from 'tropical-nomads-shared';
import { adminActor } from '@web/admin/actions';
import { apiOrigin } from '@web/api-origin';
import { callPrivate, currentAccounts } from '@web/remote-store';
import { publicLineupFromProduction } from './public-lineup';
import { loadArtistProfiles } from '@web/artists/load';
import { readTransfer, type TransferResult } from './balance-transfers';
import { readExpense, readExpenseAmount, type ExpenseResult } from './expense-input';
import { eventCurrency, readReceiptImage, type ReceiptReadResult } from './receipt-read';
import { readReceiptWithGrok } from './receipt-grok';
import { lineupActParts, lineupArtist, lineupGenres } from './lineup-artists';
import { namedShows } from './show-names';
import { loadAllOrders } from '@web/orders/load';
import { mutationFailure, type MutationReply } from './mutation-reply';

// The hosted admin talks to the API. Loading the production module here also
// loads the S3 client, which Amplify cannot resolve, and every one of these pages 500s.
function loadProductionApi() {
  return import('tropical-nomads-api/production');
}

function loadSocialApi() {
  return import('tropical-nomads-api/social');
}

async function syncSocialAfterProduction(caller: { role: 'admin'; actorId: string }, production: Production, previousDate?: string) {
  if (apiOrigin()) {
    return;
  }
  await (await loadSocialApi()).afterProductionSocialSync(caller, production, previousDate);
}

const intents = [
  'create',
  'import',
  'header',
  'add-line',
  'remove-line',
  'add-task',
  'set-task',
  'launch-task',
  'add-stage',
  'rename-stage',
  'set-stage-end',
  'add-slot',
  'save-slot',
  'remove-slot',
  'move-slot',
  'reorder-slot',
  'save-artist-booking',
  'add-logistics',
  'set-logistics',
  'remove-logistics',
  'add-travel',
  'remove-travel',
  'add-run',
  'remove-run',
  'add-scenario',
  'add-lot',
  'remove-lot',
  'prefill',
  'duplicate',
  'link-party',
  'add-debrief',
  'add-wallet',
  'crowd',
] as const;

type Intent = (typeof intents)[number];

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function intentOf(value: string): Intent | undefined {
  return intents.find((item) => item === value);
}

function euros(formData: FormData, name: string): number | undefined {
  const raw = field(formData, name);
  if (raw === '') {
    return undefined;
  }
  const cents = parseMoneyToCents(raw);
  if (cents === undefined || cents < 0) {
    throw new Error('production was not saved');
  }
  return cents;
}

function whole(formData: FormData, name: string): number | undefined {
  const raw = field(formData, name);
  if (raw === '') {
    return undefined;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error('production was not saved');
  }
  return value;
}

function checked(formData: FormData, name: string): boolean {
  return formData.get(name) === 'on';
}

function one<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function go(path: string): never {
  redirect(path);
}

function showPath(formData: FormData, id: string, section: string, notice?: string): string {
  const part = section === 'money' ? 'costs' : section === 'night' ? 'dashboard' : section === 'tickets' ? 'sales' : section;
  const params = new URLSearchParams({ part });
  const bookingId = field(formData, 'bookingId');
  if (part === 'lineup' && bookingId) params.set('artist', bookingId);
  if (notice) {
    params.set('notice', notice);
  }
  const back = field(formData, 'returnTo').split('?')[0] ?? '';
  if (back.startsWith('/admin/events/') || back.startsWith('/production/')) {
    return `${back}?${params.toString()}`;
  }
  return `/production/${id}?${params.toString()}`;
}

async function actor() {
  const current = await adminActor();
  if (!current) {
    throw new Error('production is not allowed');
  }
  return current;
}

export async function loadProductionList(): Promise<Production[]> {
  const current = await adminActor();
  if (!current) {
    return [];
  }
  try {
    if (apiOrigin()) {
      return await callPrivate<Production[]>('list-productions', { caller: current });
    }
    const { listProductions } = await loadProductionApi();
    return await listProductions(current);
  } catch {
    return [];
  }
}

let showNameSync: Promise<Production[]> | undefined;

async function applyCommand(current: { role: 'admin'; actorId: string }, id: string, version: number, command: unknown): Promise<Production> {
  if (!Number.isInteger(version)) {
    throw new Error('production was not saved');
  }
  if (apiOrigin()) {
    return callPrivate<Production>('change-production', { caller: current, id, version, command });
  }
  const { commitProductionCommand, readProduction } = await loadProductionApi();
  const previous = await readProduction(current, id);
  const saved = await commitProductionCommand(current, id, version, command);
  await syncSocialAfterProduction(current, saved, previous.dateStart);
  return saved;
}

async function writeShowNames(parties: readonly NamedParty[]): Promise<Production[]> {
  const actor = await adminActor();
  let productions = await loadProductionList();
  if (!actor) {
    return productions;
  }
  const plans = planShowLinks(namedShows(productions), parties);
  for (const plan of plans) {
    const current = productions.find((item) => item.id === plan.id);
    if (!current) {
      continue;
    }
    let saved = current;
    if (plan.title !== current.title) {
      saved = await applyCommand(actor, current.id, saved.version, { type: 'header', title: plan.title });
    }
    if (plan.partyId !== undefined && saved.partyId !== plan.partyId) {
      saved = await applyCommand(actor, current.id, saved.version, { type: 'link-party', partyId: plan.partyId });
    }
    productions = productions.map((item) => (item.id === saved.id ? saved : item));
  }
  return productions;
}

export async function syncSheetShowNames(productions: readonly Production[], parties: readonly NamedParty[]): Promise<Production[]> {
  const plans = planShowLinks(namedShows(productions), parties);
  const changed = plans.some((plan) => {
    const show = productions.find((item) => item.id === plan.id);
    return show !== undefined && (show.title !== plan.title || (plan.partyId !== undefined && show.partyId !== plan.partyId));
  });
  if (!changed) {
    return [...productions];
  }
  try {
    showNameSync ??= writeShowNames(parties).finally(() => {
      showNameSync = undefined;
    });
    return await showNameSync;
  } catch {
    return [...productions];
  }
}

export async function productionFormAction(formData: FormData): Promise<void> {
  await runProductionForm(formData, false);
}

export async function productionInlineAction(formData: FormData): Promise<MutationReply> {
  return runProductionForm(formData, true);
}

async function runProductionForm(formData: FormData, inline: boolean): Promise<MutationReply> {
  const intent = intentOf(field(formData, 'intent'));
  const section = field(formData, 'section') || 'money';
  const id = field(formData, 'id');
  const version = Number(field(formData, 'version'));
  let next = id === '' ? '/' : showPath(formData, id, section);
  try {
    const current = await actor();
    if (!intent) {
      throw new Error('production was not saved');
    }
    switch (intent) {
      case 'create': {
        const currency = one(field(formData, 'currency'), productionCurrencies, 'EUR');
        const brand = one(field(formData, 'brand'), productionBrands, 'tropical-groove');
        const input = {
          title: field(formData, 'title'),
          dateStart: field(formData, 'dateStart'),
          city: field(formData, 'city'),
          venueName: field(formData, 'venueName'),
          currency,
          brand,
          ...(field(formData, 'partyId') === '' ? {} : { partyId: field(formData, 'partyId') }),
        };
        const created = apiOrigin()
          ? await callPrivate<Production>('create-production', { caller: current, production: input })
          : await (await loadProductionApi()).commitCreateProduction(current, input);
        await syncSocialAfterProduction(current, created);
        next = showPath(formData, created.id, 'money');
        break;
      }
      case 'import': {
        if (apiOrigin()) {
          await callPrivate('import-productions', { caller: current });
        } else {
          const { commitImportOverview } = await loadProductionApi();
          await commitImportOverview(current);
        }
        const year = field(formData, 'year');
        next = /^\d{4}$/.test(year) ? `/events?year=${year}` : '/events';
        break;
      }
      case 'duplicate': {
        const created = apiOrigin()
          ? await callPrivate<Production>('duplicate-production', { caller: current, id })
          : await (await loadProductionApi()).commitDuplicateProduction(current, id);
        await syncSocialAfterProduction(current, created);
        next = showPath(formData, created.id, 'lineup');
        break;
      }
      case 'prefill': {
        const production = apiOrigin()
          ? await callPrivate<Production>('read-production', { caller: current, id })
          : await (await loadProductionApi()).readProduction(current, id);
        const sold: Record<string, number> = {};
        if (production.partyId) {
          const orders = await loadAllOrders();
          for (const order of orders) {
            if (order.status !== 'confirmed') {
              continue;
            }
            for (const line of order.lines) {
              if (line.kind === 'ticket' && line.partyId === production.partyId) {
                const key = line.detail.trim().toLowerCase();
                sold[key] = (sold[key] ?? 0) + line.quantity;
              }
            }
          }
        }
        await change(current, id, version, { type: 'prefill', sold });
        next = showPath(formData, id, 'tickets');
        break;
      }
      case 'header':
        await change(current, id, version, {
          type: 'header',
          title: field(formData, 'title'),
          dateStart: field(formData, 'dateStart'),
          city: field(formData, 'city'),
          venueName: field(formData, 'venueName'),
          brand: one(field(formData, 'brand'), productionBrands, 'tropical-groove'),
          status: one(field(formData, 'status'), productionStatuses, 'planning'),
          currency: one(field(formData, 'currency'), productionCurrencies, 'EUR'),
          budgetCents: euros(formData, 'budget') ?? 0,
          ticketGoal: whole(formData, 'ticketGoal') ?? 0,
          mark: one(field(formData, 'mark'), productionMarks, ''),
          note: field(formData, 'note'),
        });
        next = showPath(formData, id, section);
        break;
      case 'add-line':
        await change(current, id, version, { type: 'add-line', line: lineFrom(formData) });
        next = section === 'door' ? showPath(formData, id, 'door', 'saved') : showPath(formData, id, section === 'sales' ? 'sales' : 'costs');
        break;
      case 'remove-line':
        await change(current, id, version, { type: 'remove-line', lineId: field(formData, 'lineId') });
        next = section === 'door' ? showPath(formData, id, 'door', 'saved') : showPath(formData, id, section === 'sales' ? 'sales' : 'costs');
        break;
      case 'add-task':
        await change(current, id, version, {
          type: 'add-task',
          title: field(formData, 'title'),
          notes: field(formData, 'notes'),
          ownerWalletId: field(formData, 'ownerWalletId'),
          status: one(field(formData, 'status'), taskStatuses, 'open'),
          dueOn: field(formData, 'dueOn'),
        });
        next = showPath(formData, id, 'tasks', 'saved');
        break;
      case 'set-task':
        await change(current, id, version, {
          type: 'set-task',
          taskId: field(formData, 'taskId'),
          title: field(formData, 'title'),
          notes: field(formData, 'notes'),
          ownerWalletId: field(formData, 'ownerWalletId'),
          status: one(field(formData, 'status'), taskStatuses, 'open'),
          dueOn: field(formData, 'dueOn'),
        });
        next = showPath(formData, id, 'tasks', 'saved');
        break;
      case 'launch-task': {
        const actual = euros(formData, 'actual');
        const forecast = euros(formData, 'forecast');
        if (actual === undefined) {
          throw new Error('production was not saved');
        }
        await change(current, id, version, {
          type: 'launch-task',
          taskId: field(formData, 'taskId'),
          category: one(field(formData, 'category'), costCategories, 'operations'),
          actualCents: actual,
          ...(forecast === undefined ? {} : { forecastCents: forecast }),
        });
        next = showPath(formData, id, 'tasks', 'saved');
        break;
      }
      case 'add-stage':
        await change(current, id, version, { type: 'add-stage', name: field(formData, 'name') });
        next = showPath(formData, id, 'lineup');
        break;
      case 'rename-stage':
        await change(current, id, version, { type: 'rename-stage', stageId: field(formData, 'stageId'), name: field(formData, 'name') });
        next = showPath(formData, id, 'lineup');
        break;
      case 'set-stage-end':
        await change(current, id, version, { type: 'set-stage-end', stageId: field(formData, 'stageId'), endsAt: field(formData, 'closingMode') === 'inherit' ? '' : field(formData, 'endsAt') });
        next = showPath(formData, id, 'lineup');
        break;
      case 'add-slot': {
        const artist = await slotArtist(formData);
        await change(current, id, version, {
          type: 'add-slot',
          stageId: field(formData, 'stageId'),
          startsAt: field(formData, 'startsAt'),
          ...artist,
          genre: artist.genre ?? '',
        });
        next = showPath(formData, id, 'lineup');
        break;
      }
      case 'save-slot': {
        const artist = await slotArtist(formData);
        await change(current, id, version, {
          type: 'save-slot',
          stageId: field(formData, 'stageId'),
          slotId: field(formData, 'slotId'),
          startsAt: field(formData, 'startsAt'),
          ...artist,
          logistics: checked(formData, 'logistics'),
          kit: checked(formData, 'kit'),
          posted: checked(formData, 'posted'),
        });
        next = showPath(formData, id, 'lineup');
        break;
      }
      case 'remove-slot':
        await change(current, id, version, { type: 'remove-slot', stageId: field(formData, 'stageId'), slotId: field(formData, 'slotId') });
        next = showPath(formData, id, 'lineup');
        break;
      case 'move-slot':
        await change(current, id, version, {
          type: 'move-slot',
          stageId: field(formData, 'stageId'),
          slotId: field(formData, 'slotId'),
          direction: field(formData, 'direction') === 'down' ? 'down' : 'up',
        });
        next = showPath(formData, id, 'lineup');
        break;
      case 'reorder-slot': {
        const toIndex = whole(formData, 'toIndex');
        if (toIndex === undefined) {
          throw new Error('production was not saved');
        }
        await change(current, id, version, { type: 'reorder-slot', stageId: field(formData, 'stageId'), slotId: field(formData, 'slotId'), toIndex });
        next = showPath(formData, id, 'lineup');
        break;
      }
      case 'save-artist-booking': {
        const file = formData.get('file');
        const removeId = field(formData, 'removeFile');
        const upload = !removeId && file instanceof File && file.size > 0 ? file : undefined;
        if (upload && upload.size > 5_000_000) throw new Error('production was not saved');
        const update = {
          booking: {
            id: field(formData, 'bookingId'),
            name: field(formData, 'bookingName'),
            phone: field(formData, 'phone'),
            email: field(formData, 'email'),
            contract: field(formData, 'contract'),
            feeCents: removeId ? undefined : euros(formData, 'fee'),
            paidCents: removeId ? undefined : euros(formData, 'paid'),
            rider: field(formData, 'rider'),
            logistics: field(formData, 'logistics'),
            stay: field(formData, 'stay'),
            arrivesAt: field(formData, 'arrivesAt'),
            departsAt: field(formData, 'departsAt'),
          },
          removeId,
          ...(upload ? { upload: { name: upload.name, kind: field(formData, 'fileKind'), base64: Buffer.from(await upload.arrayBuffer()).toString('base64') } } : {}),
        };
        if (apiOrigin()) await callPrivate('save-artist-booking', { caller: current, id, version, change: update });
        else await (await loadProductionApi()).saveArtistBooking(current, id, version, update);
        next = showPath(formData, id, 'lineup', 'saved');
        break;
      }
      case 'add-logistics':
      case 'set-logistics':
        await change(current, id, version, {
          ...(intent === 'set-logistics' ? { type: 'set-logistics', logisticsId: field(formData, 'logisticsId') } : { type: 'add-logistics' }),
          artistName: field(formData, 'artistName'),
          bookingId: field(formData, 'bookingId'),
          kind: one(field(formData, 'kind'), logisticsKinds, 'other'),
          detail: field(formData, 'detail'),
          when: field(formData, 'when'),
          ownerWalletId: field(formData, 'ownerWalletId'),
        });
        next = showPath(formData, id, 'logistics', 'saved');
        break;
      case 'remove-logistics':
        await change(current, id, version, { type: 'remove-logistics', logisticsId: field(formData, 'logisticsId') });
        next = showPath(formData, id, 'logistics', 'saved');
        break;
      case 'add-travel':
        await change(current, id, version, {
          type: 'add-travel',
          person: field(formData, 'person'),
          arrivesAt: field(formData, 'arrivesAt'),
          departsAt: field(formData, 'departsAt'),
          fromPlace: field(formData, 'fromPlace'),
          toPlace: field(formData, 'toPlace'),
          stay: field(formData, 'stay'),
        });
        next = showPath(formData, id, 'logistics', 'saved');
        break;
      case 'remove-travel':
        await change(current, id, version, { type: 'remove-travel', travelId: field(formData, 'travelId') });
        next = showPath(formData, id, 'logistics', 'saved');
        break;
      case 'add-run':
        await change(current, id, version, {
          type: 'add-run',
          at: field(formData, 'at'),
          origin: field(formData, 'origin'),
          destination: field(formData, 'destination'),
        });
        next = showPath(formData, id, 'logistics', 'saved');
        break;
      case 'remove-run':
        await change(current, id, version, { type: 'remove-run', runId: field(formData, 'runId') });
        next = showPath(formData, id, 'logistics', 'saved');
        break;
      case 'add-scenario':
        await change(current, id, version, {
          type: 'add-scenario',
          name: field(formData, 'name'),
          kind: one(field(formData, 'kind'), scenarioKinds, 'projection'),
        });
        next = showPath(formData, id, 'tickets');
        break;
      case 'add-lot':
        await change(current, id, version, {
          type: 'add-lot',
          scenarioId: field(formData, 'scenarioId'),
          name: field(formData, 'name'),
          priceCents: euros(formData, 'price') ?? 0,
          priceWithFeeCents: euros(formData, 'priceWithFee') ?? euros(formData, 'price') ?? 0,
          quantity: whole(formData, 'quantity') ?? 0,
          free: checked(formData, 'free'),
        });
        next = showPath(formData, id, 'tickets');
        break;
      case 'remove-lot':
        await change(current, id, version, { type: 'remove-lot', scenarioId: field(formData, 'scenarioId'), lotId: field(formData, 'lotId') });
        next = showPath(formData, id, 'tickets');
        break;
      case 'link-party':
        await change(current, id, version, { type: 'link-party', partyId: field(formData, 'partyId') });
        next = showPath(formData, id, section);
        break;
      case 'add-debrief':
        await change(current, id, version, {
          type: 'add-debrief',
          tone: one(field(formData, 'tone'), debriefTones, 'note'),
          body: field(formData, 'body'),
        });
        next = showPath(formData, id, 'night');
        break;
      case 'add-wallet':
        await change(current, id, version, { type: 'add-wallet', name: field(formData, 'name') });
        next = showPath(formData, id, 'money');
        break;
      case 'crowd': {
        const ticketing = field(formData, 'ticketing') === 'external' ? 'external' : 'platform';
        await change(current, id, version, {
          type: 'set-crowd',
          ticketing,
          ticketsSold: whole(formData, 'ticketsSold') ?? null,
          attendance: whole(formData, 'attendance') ?? null,
        });
        next = showPath(formData, id, 'sales', 'saved');
        break;
      }
      default: {
        const unexpected: never = intent;
        throw new Error(`production was not saved: ${String(unexpected)}`);
      }
    }
  } catch (error) {
    if (isRedirect(error)) {
      throw error;
    }
    if (inline) return { error: mutationFailure(error, 'production') };
    const message = error instanceof Error ? error.message : '';
    const notice = message.includes('changed') ? 'conflict' : 'invalid';
    go(id === '' ? '/' : showPath(formData, id, section, notice));
  }
  if (section === 'lineup' && id !== '') {
    const production = (await loadProductionList()).find((item) => item.id === id);
    if (production) {
      await publishEventLineup(production);
    }
  }
  if (inline) return { path: next };
  go(next);
}

function isRedirect(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'digest' in error && String((error as { digest?: unknown }).digest).includes('NEXT_REDIRECT');
}

function sameCity(left: string, right: string): boolean {
  const city = left.trim().toLowerCase();
  return city !== '' && city === right.trim().toLowerCase();
}

function dayGap(left: string, right: string): number {
  const start = Date.parse(`${left.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${right.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.abs(start - end) / 86400000;
}

export async function ensureEventProduction(input: {
  partyId: string;
  title: string;
  dateStart: string;
  city: string;
  venueName: string;
}): Promise<Production | undefined> {
  const current = await adminActor();
  if (!current || input.partyId.trim() === '') {
    return undefined;
  }
  const list = await loadProductionList();
  const linked = list.find((item) => item.partyId === input.partyId);
  if (linked) {
    return linked;
  }
  const match = list
    .filter((item) => item.partyId === undefined && sameCity(item.city, input.city))
    .map((item) => ({ item, gap: dayGap(item.dateStart, input.dateStart) }))
    .filter((row) => row.gap <= 1)
    .sort((left, right) => left.gap - right.gap)[0]?.item;
  if (match) {
    await change(current, match.id, match.version, { type: 'link-party', partyId: input.partyId });
    const again = await loadProductionList();
    const linkedMatch = again.find((item) => item.id === match.id);
    if (linkedMatch) {
      await publishEventLineup(linkedMatch);
    }
    return linkedMatch;
  }
  const createdInput = {
    title: input.title,
    dateStart: input.dateStart.slice(0, 10),
    city: input.city,
    venueName: input.venueName,
    currency: 'EUR' as const,
    brand: input.title.toLowerCase().includes('nomads') ? ('tropical-nomads' as const) : ('tropical-groove' as const),
    partyId: input.partyId,
  };
  const created = apiOrigin()
    ? await callPrivate<Production>('create-production', { caller: current, production: createdInput })
    : await (await loadProductionApi()).commitCreateProduction(current, createdInput);
  await syncSocialAfterProduction(current, created);
  await publishEventLineup(created);
  return created;
}

async function publishEventLineup(production: Production): Promise<void> {
  const partyId = production.partyId?.trim() ?? '';
  if (partyId === '') {
    return;
  }
  const current = await adminActor();
  if (!current) {
    return;
  }
  const artists = (await loadArtistProfiles()).map(({ id, name, country, isoCountry, flag, genres }) => ({
    id, name, country, genres, ...(isoCountry ? { isoCountry } : {}), ...(flag ? { flag } : {}),
  }));
  const published = publicLineupFromProduction(production, artists);
  if (published.cardArtists.length === 0) {
    return;
  }
  try {
    if (apiOrigin()) {
      await callPrivate('publish-party-lineup', {
        caller: current,
        id: partyId,
        stages: published.stages,
        cardArtists: published.cardArtists,
      });
      return;
    }
    const { commitPartyLineup } = await import('tropical-nomads-api/parties');
    await commitPartyLineup(partyId, published.stages, published.cardArtists, await currentAccounts(), current);
  } catch {
    // The public page keeps the last published lineup if this write fails.
  }
}

async function change(current: { role: 'admin'; actorId: string }, id: string, version: number, command: unknown): Promise<void> {
  if (!Number.isInteger(version)) {
    throw new Error('production was not saved');
  }
  if (apiOrigin()) {
    await callPrivate('change-production', { caller: current, id, version, command });
    return;
  }
  const { commitProductionCommand } = await loadProductionApi();
  await commitProductionCommand(current, id, version, command);
}

export async function saveTransfer(id: string, version: number, data: FormData): Promise<TransferResult> {
  const parsed = readTransfer(data);
  if (parsed.error) return parsed.error;
  try {
    await change(await actor(), id, version, { type: 'add-line', line: parsed.line });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'production was changed') return 'failed';
    refresh();
    return 'conflict';
  }
  refresh();
  return 'saved';
}

export async function readReceiptAction(currency: string, data: FormData): Promise<ReceiptReadResult> {
  const current = await adminActor();
  if (!current) return { ok: false, error: 'denied' };
  const expected = eventCurrency(currency);
  const file = data.get('receipt');
  if (!expected || !(file instanceof File)) return { ok: false, error: 'invalidImage' };
  const image = readReceiptImage(new Uint8Array(await file.arrayBuffer()));
  if (!image) return { ok: false, error: 'invalidImage' };
  return readReceiptWithGrok(image, expected);
}

export async function saveExpense(id: string, version: number, data: FormData): Promise<ExpenseResult> {
  const parsed = readExpense(data);
  if (parsed.error) return parsed.error;
  try {
    await change(await actor(), id, version, { type: 'add-line', line: parsed.line });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'production was changed') return 'failed';
    refresh();
    return 'conflict';
  }
  refresh();
  return 'saved';
}

export async function updateExpenseAmount(
  id: string,
  version: number,
  lineId: string,
  amountField: 'forecast' | 'actual',
  raw: string,
): Promise<ExpenseResult> {
  const parsed = readExpenseAmount(raw);
  if ('error' in parsed) return parsed.error;
  try {
    await change(await actor(), id, version, {
      type: 'set-expense-amount',
      lineId,
      field: amountField,
      cents: parsed.cents === undefined ? null : parsed.cents,
    });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'production was changed') return 'failed';
    refresh();
    return 'conflict';
  }
  refresh();
  return 'saved';
}

export async function updateExpenseDetail(
  id: string,
  version: number,
  lineId: string,
  field: 'description' | 'category' | 'walletId' | 'at' | 'hasInvoice',
  value: string,
): Promise<ExpenseResult> {
  const detail = value.trim();
  if (field === 'description' && detail === '') return 'required';
  if (field === 'at' && detail !== '') {
    const parsed = new Date(`${detail}T00:00:00Z`);
    if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(detail) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== detail) return 'invalidDate';
  }
  if (field === 'hasInvoice' && detail !== 'true' && detail !== 'false') return 'failed';
  try {
    await change(await actor(), id, version, { type: 'set-expense-detail', lineId, field, value: detail });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'production was changed') return 'failed';
    refresh();
    return 'conflict';
  }
  refresh();
  return 'saved';
}

export async function removeExpense(id: string, version: number, lineId: string): Promise<ExpenseResult> {
  try {
    const current = await actor();
    const production = apiOrigin()
      ? await callPrivate<Production>('read-production', { caller: current, id })
      : await (await loadProductionApi()).readProduction(current, id);
    if (production.version !== version) {
      refresh();
      return 'conflict';
    }
    if (!production.lines.some((line) => line.id === lineId && line.kind === 'outflow')) return 'failed';
    await change(current, id, version, { type: 'remove-line', lineId });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'production was changed') return 'failed';
    refresh();
    return 'conflict';
  }
  refresh();
  return 'removed';
}

async function slotArtist(formData: FormData) {
  const primary = field(formData, 'artistName');
  const b2b = checked(formData, 'isB2b');
  const partner = b2b ? field(formData, 'b2bArtist') : '';
  if (b2b && (!primary || !partner)) {
    throw new Error('production was not saved');
  }
  const artistName = partner ? `${primary} b2b ${partner}` : primary;
  const artists = await loadArtistProfiles();
  const acts = lineupActParts(artistName, artists).filter((_, index) => index % 2 === 0);
  const matches = acts.map((name) => lineupArtist(name, artists));
  const known = matches[0];
  const genre = lineupGenres(matches);
  return {
    artistName,
    artistId: known?.id ?? '',
    ...(genre !== undefined ? { artistIds: matches.map((artist) => artist?.id ?? ''), genre } : {}),
    country: known?.country || field(formData, 'country'),
  };
}

function lineFrom(formData: FormData): unknown {
  const kind = field(formData, 'kind');
  const walletId = field(formData, 'walletId');
  const description = field(formData, 'description');
  const at = field(formData, 'at');
  const hasInvoice = checked(formData, 'hasInvoice');
  const forecast = euros(formData, 'forecast');
  const actual = euros(formData, 'actual');
  if (kind === 'inflow' || kind === 'transfer') {
    if (actual === undefined) {
      throw new Error('production was not saved');
    }
  }
  if (kind === 'inflow') {
    return {
      kind,
      walletId,
      channel: one(field(formData, 'channel'), moneyChannels, 'cash'),
      description,
      at,
      hasInvoice,
      actualCents: actual,
      ...(forecast === undefined ? {} : { forecastCents: forecast }),
    };
  }
  if (kind === 'transfer') {
    return {
      kind,
      walletId,
      counterWalletId: field(formData, 'counterWalletId'),
      description,
      at,
      hasInvoice,
      actualCents: actual,
    };
  }
  if (forecast === undefined && actual === undefined) {
    throw new Error('production was not saved');
  }
  return {
    kind: 'outflow',
    walletId,
    category: one(field(formData, 'category'), costCategories, 'operations'),
    description,
    at,
    hasInvoice,
    ...(forecast === undefined ? {} : { forecastCents: forecast }),
    ...(actual === undefined ? {} : { actualCents: actual }),
  };
}

export type { ProductionBrand, ProductionCurrency };

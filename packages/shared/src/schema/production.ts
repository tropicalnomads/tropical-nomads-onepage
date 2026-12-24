import { containsCardNumber, fail, finish, isRecord, ok, type ParseResult } from './result.ts';
import { parseEnum } from './values.ts';

export const productionFields = [
  'id',
  'version',
  'partyId',
  'title',
  'dateStart',
  'city',
  'venueName',
  'brand',
  'socialDefaultDesigner',
  'status',
  'currency',
  'budgetCents',
  'ticketGoal',
  'ticketing',
  'ticketsSold',
  'attendance',
  'mark',
  'source',
  'note',
  'wallets',
  'stages',
  'lines',
  'tasks',
  'scenarios',
  'travel',
  'runs',
  'debrief',
  'createdAt',
  'updatedAt',
] as const;

export const seedWalletIds = ['julio', 'gui', 'shiva', 'psygroove'] as const;

export const costCategories = [
  'food',
  'art',
  'audiovisual',
  'decor',
  'lineup',
  'marketing',
  'operations',
  'transport',
  'venue',
  'accommodation',
] as const;
export type CostCategory = (typeof costCategories)[number];

export const moneyChannels = ['cash', 'eventbrite', 'sumup', 'revolut', 'list'] as const;
export type MoneyChannel = (typeof moneyChannels)[number];

export const productionBrands = ['tropical-groove', 'tropical-nomads', 'other'] as const;
export type ProductionBrand = (typeof productionBrands)[number];

export const productionStatuses = ['planning', 'booked', 'done', 'cancelled'] as const;
export type ProductionStatus = (typeof productionStatuses)[number];

export const productionCurrencies = ['EUR', 'GBP'] as const;
export type ProductionCurrency = (typeof productionCurrencies)[number];

export const productionMarks = ['', 'A', 'C', 'S'] as const;
export type ProductionMark = (typeof productionMarks)[number];

export const productionSources = ['app', 'sheet'] as const;
export type ProductionSource = (typeof productionSources)[number];

export const ticketingSources = ['platform', 'external'] as const;
export type TicketingSource = (typeof ticketingSources)[number];

export const walletKinds = ['person', 'account', 'other'] as const;
export type WalletKind = (typeof walletKinds)[number];

export const taskStatuses = ['open', 'doing', 'to_pay', 'done'] as const;
export type TaskStatus = (typeof taskStatuses)[number];

export const scenarioKinds = ['actual', 'projection'] as const;
export type ScenarioKind = (typeof scenarioKinds)[number];

export const debriefTones = ['positive', 'negative', 'proposal', 'note'] as const;
export type DebriefTone = (typeof debriefTones)[number];

export interface CrewWallet {
  id: string;
  name: string;
  kind: WalletKind;
  userSub?: string;
}

export interface CrewWalletAccount {
  sub: string;
  email: string;
  username: string;
  status: string;
}

function activeAccount(
  profiles: readonly CrewWalletAccount[],
  match: (profile: CrewWalletAccount) => boolean,
): CrewWalletAccount | undefined {
  return profiles.find((profile) => profile.status === 'active' && match(profile));
}

/** Attach the crew wallets to the matching admin accounts. Gui stays unlinked. */
export function linkCrewWallets(wallets: readonly CrewWallet[], profiles: readonly CrewWalletAccount[]): CrewWallet[] {
  const julio = activeAccount(
    profiles,
    (profile) => profile.email.trim().toLowerCase() === 'juliolpiva@hotmail.com' || profile.username.trim().toLowerCase() === 'juliolpiva',
  );
  const shiva = activeAccount(
    profiles,
    (profile) => {
      const username = profile.username.trim().toLowerCase();
      const email = profile.email.trim().toLowerCase();
      return username === 'shivaion' || username === 'shivaionmusic' || email.includes('shivaion');
    },
  );
  return wallets.map((wallet) => {
    if (wallet.id === 'julio' && julio) {
      return { ...wallet, userSub: julio.sub };
    }
    if (wallet.id === 'shiva' && shiva) {
      return { ...wallet, userSub: shiva.sub };
    }
    if (wallet.id === 'gui') {
      const { userSub: _ignored, ...open } = wallet;
      return open;
    }
    return wallet;
  });
}

export interface MoneyLine {
  id: string;
  kind: 'outflow' | 'inflow' | 'transfer';
  walletId: string;
  counterWalletId?: string;
  category?: CostCategory;
  channel?: MoneyChannel;
  forecastCents?: number;
  actualCents?: number;
  description: string;
  at: string;
  hasInvoice: boolean;
  taskId?: string;
  source: ProductionSource;
}

export interface StageSlot {
  id: string;
  startsAt: string;
  artistName: string;
  artistId?: string;
  /** IDs aligned with the acts in artistName; empty entries represent unlinked acts. */
  artistIds?: string[];
  genre: string;
  country: string;
  logistics: boolean;
  kit: boolean;
  posted: boolean;
}

export interface ProductionStage {
  id: string;
  name: string;
  endsAt?: string;
  slots: StageSlot[];
}

export interface ArtistBookingFile {
  id: string;
  name: string;
  kind: 'contract' | 'rider' | 'other';
}

export interface ArtistBooking {
  id: string;
  name: string;
  phone: string;
  email: string;
  contract: 'undecided' | 'not-needed' | 'needed' | 'signed';
  rider: string;
  feeCents?: number;
  paidCents?: number;
  logistics: string;
  stay: string;
  arrivesAt: string;
  departsAt: string;
  files: ArtistBookingFile[];
}

export interface ProductionTask {
  id: string;
  title: string;
  notes: string;
  ownerWalletId: string;
  status: TaskStatus;
  dueOn?: string;
  lineId?: string;
}

export interface TicketLot {
  id: string;
  name: string;
  priceCents: number;
  priceWithFeeCents: number;
  quantity: number;
  free: boolean;
}

export interface TicketScenario {
  id: string;
  name: string;
  kind: ScenarioKind;
  lots: TicketLot[];
}

export interface TravelLeg {
  id: string;
  person: string;
  arrivesAt: string;
  departsAt: string;
  fromPlace: string;
  toPlace: string;
  stay: string;
}

export const logisticsKinds = ['pickup', 'dropoff', 'stay', 'flight', 'other'] as const;
export type LogisticsKind = (typeof logisticsKinds)[number];

/** An arrangement for one artist and the task owned by the person responsible. */
export interface ArtistLogistics {
  id: string;
  artistName: string;
  bookingId?: string;
  kind: LogisticsKind;
  detail: string;
  when: string;
  ownerWalletId: string;
  taskId: string;
}

export interface RunStop {
  id: string;
  at: string;
  origin: string;
  destination: string;
}

export interface DebriefNote {
  id: string;
  tone: DebriefTone;
  body: string;
}

export interface Production {
  id: string;
  version: number;
  partyId?: string;
  title: string;
  dateStart: string;
  city: string;
  venueName: string;
  brand: ProductionBrand;
  socialDefaultDesigner?: string;
  status: ProductionStatus;
  currency: ProductionCurrency;
  budgetCents: number;
  ticketGoal: number;
  /** `platform` sells through this site. `external` records a seller such as Eventbrite. */
  ticketing?: TicketingSource;
  /** Paid tickets recorded outside this site. */
  ticketsSold?: number;
  /** People who went, including guests. */
  attendance?: number;
  mark: ProductionMark;
  source: ProductionSource;
  note: string;
  wallets: CrewWallet[];
  stages: ProductionStage[];
  artistBookings?: ArtistBooking[];
  lines: MoneyLine[];
  tasks: ProductionTask[];
  scenarios: TicketScenario[];
  travel: TravelLeg[];
  logisticsItems?: ArtistLogistics[];
  runs: RunStop[];
  debrief: DebriefNote[];
  createdAt: string;
  updatedAt: string;
}

export interface CategoryTotal {
  category: CostCategory;
  forecastCents: number;
  realCents: number;
}

export interface WalletSettlement {
  walletId: string;
  name: string;
  paidCents: number;
  holdingCents: number;
  transferInCents: number;
  transferOutCents: number;
  balanceCents: number;
}

export interface ShowSettlement {
  forecastOutCents: number;
  realOutCents: number;
  forecastInCents: number;
  realInCents: number;
  forecastResultCents: number;
  realResultCents: number;
  categories: CategoryTotal[];
  wallets: WalletSettlement[];
}

export interface ScenarioTotals {
  heads: number;
  paidHeads: number;
  cents: number;
}

export function seedWallets(): CrewWallet[] {
  return [
    { id: 'julio', name: 'Júlio', kind: 'person' },
    { id: 'gui', name: 'Gui', kind: 'person' },
    { id: 'shiva', name: 'Shiva', kind: 'person' },
    { id: 'psygroove', name: 'Conta Psy Groove', kind: 'account' },
  ];
}

export function parseMoneyToCents(input: string): number | undefined {
  const trimmed = input.trim().replace(/\s/g, '');
  if (trimmed === '') {
    return undefined;
  }
  const negative = trimmed.startsWith('-') || trimmed.startsWith('−');
  const body = trimmed.replace(/^[−-]/, '').replace(/[€£]/g, '');
  const european = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(body) || /^\d+(,\d{1,2})?$/.test(body);
  const decimalDot = /^\d+\.\d{1,2}$/.test(body);
  if (!european && !decimalDot) {
    return undefined;
  }
  let euros: string;
  let cents: string;
  if (body.includes(',') && body.lastIndexOf(',') > body.lastIndexOf('.')) {
    const [whole, frac = ''] = body.split(',');
    euros = whole.replace(/\./g, '');
    cents = frac.padEnd(2, '0').slice(0, 2);
  } else if (decimalDot) {
    const [whole, frac = ''] = body.split('.');
    euros = whole;
    cents = frac.padEnd(2, '0').slice(0, 2);
  } else {
    euros = body.replace(/\./g, '');
    cents = '00';
  }
  if (!/^\d+$/.test(euros) || !/^\d{2}$/.test(cents)) {
    return undefined;
  }
  const value = Number(euros) * 100 + Number(cents);
  if (!Number.isSafeInteger(value)) {
    return undefined;
  }
  return negative ? -value : value;
}

export function formatMoney(cents: number, currency: ProductionCurrency): string {
  const sign = cents < 0 ? '−' : '';
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const frac = String(absolute % 100).padStart(2, '0');
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const symbol = currency === 'GBP' ? '£' : '€';
  return `${sign}${symbol}${grouped},${frac}`;
}

function text(record: Record<string, unknown>, field: string, errors: string[], required: boolean): string | undefined {
  if (!(field in record) || record[field] === undefined) {
    if (required) {
      errors.push(`${field} is required`);
    }
    return required ? undefined : '';
  }
  if (typeof record[field] !== 'string') {
    errors.push(`${field} must be a string`);
    return undefined;
  }
  return record[field];
}

function requiredId(record: Record<string, unknown>, errors: string[]): string | undefined {
  const id = text(record, 'id', errors, true);
  if (id === undefined) {
    return undefined;
  }
  if (id.trim() === '' || id.length > 80 || /\s/.test(id)) {
    errors.push('id is not allowed');
    return undefined;
  }
  return id;
}

function cents(record: Record<string, unknown>, field: string, errors: string[], min: number): number | undefined {
  const value = record[field];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
    errors.push(`${field} is out of range`);
    return undefined;
  }
  return value;
}

function optionalCents(record: Record<string, unknown>, field: string, errors: string[]): number | undefined {
  if (!(field in record) || record[field] === undefined) {
    return undefined;
  }
  return cents(record, field, errors, 0);
}

function flag(record: Record<string, unknown>, field: string, errors: string[]): boolean | undefined {
  const value = record[field];
  if (typeof value !== 'boolean') {
    errors.push(`${field} is required`);
    return undefined;
  }
  return value;
}

function rejectKeys(record: Record<string, unknown>, allowed: readonly string[], errors: string[]): void {
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      errors.push(`${key} is not a field`);
    }
  }
}

function parseWallet(value: unknown): ParseResult<CrewWallet> {
  if (!isRecord(value)) {
    return fail('wallet must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'name', 'kind', 'userSub'], errors);
  const id = requiredId(value, errors);
  const name = text(value, 'name', errors, true);
  const kind = parseEnum(value.kind, walletKinds, 'kind');
  const userSub = text(value, 'userSub', errors, false);
  if (!kind.ok) {
    errors.push(...kind.errors);
  }
  if (errors.length > 0 || id === undefined || name === undefined || !kind.ok) {
    return fail(errors.length > 0 ? errors : 'wallet was not accepted');
  }
  return ok({ id, name, kind: kind.value, ...(userSub ? { userSub } : {}) });
}

function parseLine(value: unknown): ParseResult<MoneyLine> {
  if (!isRecord(value)) {
    return fail('line must be an object');
  }
  const errors: string[] = [];
  const kind = value.kind;
  if (kind !== 'outflow' && kind !== 'inflow' && kind !== 'transfer') {
    errors.push('kind is not allowed');
  }
  const allowed = ['id', 'kind', 'walletId', 'description', 'at', 'hasInvoice', 'source', 'forecastCents', 'actualCents', 'taskId'];
  if (kind === 'outflow') {
    allowed.push('category');
  }
  if (kind === 'inflow') {
    allowed.push('channel');
  }
  if (kind === 'transfer') {
    allowed.push('counterWalletId');
  }
  rejectKeys(value, allowed, errors);
  const id = requiredId(value, errors);
  const walletId = text(value, 'walletId', errors, true);
  const description = text(value, 'description', errors, false);
  const at = text(value, 'at', errors, false);
  const hasInvoice = flag(value, 'hasInvoice', errors);
  const source = parseEnum(value.source, productionSources, 'source');
  if (!source.ok) {
    errors.push(...source.errors);
  }
  const forecastCents = optionalCents(value, 'forecastCents', errors);
  const actualCents = optionalCents(value, 'actualCents', errors);
  const taskId = text(value, 'taskId', errors, false);
  let category: CostCategory | undefined;
  let channel: MoneyChannel | undefined;
  let counterWalletId: string | undefined;
  if (kind === 'outflow') {
    const parsed = parseEnum(value.category, costCategories, 'category');
    if (!parsed.ok) {
      errors.push(...parsed.errors);
    } else {
      category = parsed.value;
    }
    if (forecastCents === undefined && actualCents === undefined) {
      errors.push('amount is required');
    }
  }
  if (kind === 'inflow') {
    const parsed = parseEnum(value.channel, moneyChannels, 'channel');
    if (!parsed.ok) {
      errors.push(...parsed.errors);
    } else {
      channel = parsed.value;
    }
    if (actualCents === undefined) {
      errors.push('actualCents is required');
    }
  }
  if (kind === 'transfer') {
    counterWalletId = text(value, 'counterWalletId', errors, true);
    if (actualCents === undefined) {
      errors.push('actualCents is required');
    }
    if (counterWalletId !== undefined && counterWalletId === walletId) {
      errors.push('counterWalletId is not allowed');
    }
  }
  if (
    errors.length > 0 ||
    id === undefined ||
    walletId === undefined ||
    description === undefined ||
    at === undefined ||
    hasInvoice === undefined ||
    !source.ok ||
    (kind !== 'outflow' && kind !== 'inflow' && kind !== 'transfer')
  ) {
    return fail(errors.length > 0 ? errors : 'line was not accepted');
  }
  return ok({
    id,
    kind,
    walletId,
    description,
    at,
    hasInvoice,
    source: source.value,
    ...(forecastCents === undefined ? {} : { forecastCents }),
    ...(actualCents === undefined ? {} : { actualCents }),
    ...(taskId === undefined || taskId === '' ? {} : { taskId }),
    ...(category === undefined ? {} : { category }),
    ...(channel === undefined ? {} : { channel }),
    ...(counterWalletId === undefined ? {} : { counterWalletId }),
  });
}

function parseSlot(value: unknown): ParseResult<StageSlot> {
  if (!isRecord(value)) {
    return fail('slot must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'startsAt', 'artistName', 'artistId', 'artistIds', 'genre', 'country', 'logistics', 'kit', 'posted'], errors);
  const id = requiredId(value, errors);
  const startsAt = text(value, 'startsAt', errors, false);
  const artistName = text(value, 'artistName', errors, false);
  const artistId = text(value, 'artistId', errors, false);
  const artistIds: string[] = [];
  if (value.artistIds !== undefined) {
    if (!Array.isArray(value.artistIds) || value.artistIds.some((id) => typeof id !== 'string')) {
      errors.push('artistIds must be an array of strings');
    } else {
      for (const id of value.artistIds) artistIds.push(id.trim());
    }
  }
  const genre = text(value, 'genre', errors, false);
  const country = text(value, 'country', errors, false);
  const logistics = flag(value, 'logistics', errors);
  const kit = flag(value, 'kit', errors);
  const posted = flag(value, 'posted', errors);
  if (
    errors.length > 0 ||
    id === undefined ||
    startsAt === undefined ||
    artistName === undefined ||
    genre === undefined ||
    country === undefined ||
    logistics === undefined ||
    kit === undefined ||
    posted === undefined
  ) {
    return fail(errors.length > 0 ? errors : 'slot was not accepted');
  }
  return ok({
    id,
    startsAt,
    artistName,
    genre,
    country,
    logistics,
    kit,
    posted,
    ...(artistId !== undefined && artistId.trim() !== '' ? { artistId: artistId.trim() } : {}),
    ...(artistIds.some(Boolean) ? { artistIds } : {}),
  });
}

function parseStage(value: unknown): ParseResult<ProductionStage> {
  if (!isRecord(value)) {
    return fail('stage must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'name', 'endsAt', 'slots'], errors);
  const id = requiredId(value, errors);
  const name = text(value, 'name', errors, true);
  const endsAt = text(value, 'endsAt', errors, false);
  if (endsAt !== undefined && endsAt !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(endsAt)) {
    errors.push('endsAt is not allowed');
  }
  const slots = parseItems(value.slots, 'slots', parseSlot, errors);
  if (errors.length > 0 || id === undefined || name === undefined || slots === undefined) {
    return fail(errors.length > 0 ? errors : 'stage was not accepted');
  }
  return ok({ id, name, slots, ...(endsAt ? { endsAt } : {}) });
}

function parseBookingFile(value: unknown): ParseResult<ArtistBookingFile> {
  if (!isRecord(value)) return fail('invalid artist file');
  const errors: string[] = [];
  rejectKeys(value, ['id', 'name', 'kind'], errors);
  const id = requiredId(value, errors);
  const name = text(value, 'name', errors, true);
  const kind = parseEnum(value.kind, ['contract', 'rider', 'other'] as const, 'kind');
  if (!id || !/^[a-f0-9]{16}$/.test(id) || !name || name.length > 180 || !kind.ok) return fail('invalid artist file');
  return finish(errors, { id, name, kind: kind.value });
}

export function parseArtistBooking(value: unknown): ParseResult<ArtistBooking> {
  if (!isRecord(value)) return fail('invalid artist booking');
  const errors: string[] = [];
  rejectKeys(value, ['id', 'name', 'phone', 'email', 'contract', 'rider', 'feeCents', 'paidCents', 'logistics', 'stay', 'arrivesAt', 'departsAt', 'files'], errors);
  const id = text(value, 'id', errors, true);
  const get = (field: string) => text(value, field, errors, false) ?? '';
  const name = get('name');
  const phone = get('phone');
  const email = get('email');
  const rider = get('rider');
  const logistics = get('logistics');
  const stay = get('stay');
  const arrivesAt = get('arrivesAt');
  const departsAt = get('departsAt');
  const contract = parseEnum(value.contract, ['undecided', 'not-needed', 'needed', 'signed'] as const, 'contract');
  const feeCents = optionalCents(value, 'feeCents', errors);
  const paidCents = optionalCents(value, 'paidCents', errors);
  const files = parseItems(value.files, 'files', parseBookingFile, errors);
  if (!id || id.length > 240 || name.length > 240 || !contract.ok || !files || files.length > 20 || phone.length > 80 || email.length > 254 || stay.length > 500 || rider.length > 6000 || logistics.length > 6000) {
    return fail('invalid artist booking');
  }
  uniqueIds(files.map((file) => file.id), 'files', errors);
  for (const date of [arrivesAt, departsAt]) {
    if (date && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)))) {
      errors.push('invalid artist travel time');
    }
  }
  if (arrivesAt && departsAt && arrivesAt > departsAt) errors.push('artist departure is before arrival');
  return finish(errors, { id, name, phone, email, contract: contract.value, rider, logistics, stay, arrivesAt, departsAt, files,
    ...(feeCents === undefined ? {} : { feeCents }), ...(paidCents === undefined ? {} : { paidCents }),
  });
}

function parseTask(value: unknown): ParseResult<ProductionTask> {
  if (!isRecord(value)) {
    return fail('task must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'title', 'notes', 'ownerWalletId', 'status', 'dueOn', 'lineId'], errors);
  const id = requiredId(value, errors);
  const title = text(value, 'title', errors, true);
  const notes = text(value, 'notes', errors, false);
  const ownerWalletId = text(value, 'ownerWalletId', errors, true);
  const status = parseEnum(value.status, taskStatuses, 'status');
  if (!status.ok) {
    errors.push(...status.errors);
  }
  const dueOn = text(value, 'dueOn', errors, false);
  const lineId = text(value, 'lineId', errors, false);
  if (errors.length > 0 || id === undefined || title === undefined || notes === undefined || ownerWalletId === undefined || !status.ok) {
    return fail(errors.length > 0 ? errors : 'task was not accepted');
  }
  return ok({
    id,
    title,
    notes,
    ownerWalletId,
    status: status.value,
    ...(dueOn === undefined || dueOn === '' ? {} : { dueOn }),
    ...(lineId === undefined || lineId === '' ? {} : { lineId }),
  });
}

function parseLot(value: unknown): ParseResult<TicketLot> {
  if (!isRecord(value)) {
    return fail('lot must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'name', 'priceCents', 'priceWithFeeCents', 'quantity', 'free'], errors);
  const id = requiredId(value, errors);
  const name = text(value, 'name', errors, true);
  const priceCents = cents(value, 'priceCents', errors, 0);
  const priceWithFeeCents = cents(value, 'priceWithFeeCents', errors, 0);
  const quantity = cents(value, 'quantity', errors, 0);
  const free = flag(value, 'free', errors);
  if (
    errors.length > 0 ||
    id === undefined ||
    name === undefined ||
    priceCents === undefined ||
    priceWithFeeCents === undefined ||
    quantity === undefined ||
    free === undefined
  ) {
    return fail(errors.length > 0 ? errors : 'lot was not accepted');
  }
  return ok({ id, name, priceCents, priceWithFeeCents, quantity, free });
}

function parseScenario(value: unknown): ParseResult<TicketScenario> {
  if (!isRecord(value)) {
    return fail('scenario must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'name', 'kind', 'lots'], errors);
  const id = requiredId(value, errors);
  const name = text(value, 'name', errors, true);
  const kind = parseEnum(value.kind, scenarioKinds, 'kind');
  if (!kind.ok) {
    errors.push(...kind.errors);
  }
  const lots = parseItems(value.lots, 'lots', parseLot, errors);
  if (errors.length > 0 || id === undefined || name === undefined || !kind.ok || lots === undefined) {
    return fail(errors.length > 0 ? errors : 'scenario was not accepted');
  }
  return ok({ id, name, kind: kind.value, lots });
}

function parseArtistLogistics(value: unknown): ParseResult<ArtistLogistics> {
  if (!isRecord(value)) return fail('logistics must be an object');
  const errors: string[] = [];
  rejectKeys(value, ['id', 'artistName', 'bookingId', 'kind', 'detail', 'when', 'ownerWalletId', 'taskId'], errors);
  const id = requiredId(value, errors);
  const artistName = text(value, 'artistName', errors, true)?.trim();
  const bookingId = text(value, 'bookingId', errors, false)?.trim();
  const kind = parseEnum(value.kind, logisticsKinds, 'kind');
  if (!kind.ok) errors.push(...kind.errors);
  const detail = text(value, 'detail', errors, false)?.trim();
  const when = text(value, 'when', errors, false)?.trim();
  const ownerWalletId = text(value, 'ownerWalletId', errors, true)?.trim();
  const taskId = text(value, 'taskId', errors, true)?.trim();
  if (artistName === '') errors.push('artistName is required');
  if (when && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) errors.push('invalid logistics time');
  if (errors.length > 0 || !id || !artistName || bookingId === undefined || !kind.ok || detail === undefined || when === undefined || !ownerWalletId || !taskId) {
    return fail(errors.length > 0 ? errors : 'logistics was not accepted');
  }
  return ok({
    id, artistName, kind: kind.value, detail, when, ownerWalletId, taskId,
    ...(bookingId ? { bookingId } : {}),
  });
}

function parseTravel(value: unknown): ParseResult<TravelLeg> {
  if (!isRecord(value)) {
    return fail('travel must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'person', 'arrivesAt', 'departsAt', 'fromPlace', 'toPlace', 'stay'], errors);
  const id = requiredId(value, errors);
  const person = text(value, 'person', errors, true);
  const arrivesAt = text(value, 'arrivesAt', errors, false);
  const departsAt = text(value, 'departsAt', errors, false);
  const fromPlace = text(value, 'fromPlace', errors, false);
  const toPlace = text(value, 'toPlace', errors, false);
  const stay = text(value, 'stay', errors, false);
  if (
    errors.length > 0 ||
    id === undefined ||
    person === undefined ||
    arrivesAt === undefined ||
    departsAt === undefined ||
    fromPlace === undefined ||
    toPlace === undefined ||
    stay === undefined
  ) {
    return fail(errors.length > 0 ? errors : 'travel was not accepted');
  }
  return ok({ id, person, arrivesAt, departsAt, fromPlace, toPlace, stay });
}

function parseRun(value: unknown): ParseResult<RunStop> {
  if (!isRecord(value)) {
    return fail('run must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'at', 'origin', 'destination'], errors);
  const id = requiredId(value, errors);
  const at = text(value, 'at', errors, false);
  const origin = text(value, 'origin', errors, true);
  const destination = text(value, 'destination', errors, true);
  if (errors.length > 0 || id === undefined || at === undefined || origin === undefined || destination === undefined) {
    return fail(errors.length > 0 ? errors : 'run was not accepted');
  }
  return ok({ id, at, origin, destination });
}

function parseDebrief(value: unknown): ParseResult<DebriefNote> {
  if (!isRecord(value)) {
    return fail('debrief must be an object');
  }
  const errors: string[] = [];
  rejectKeys(value, ['id', 'tone', 'body'], errors);
  const id = requiredId(value, errors);
  const tone = parseEnum(value.tone, debriefTones, 'tone');
  if (!tone.ok) {
    errors.push(...tone.errors);
  }
  const body = text(value, 'body', errors, true);
  if (errors.length > 0 || id === undefined || !tone.ok || body === undefined) {
    return fail(errors.length > 0 ? errors : 'debrief was not accepted');
  }
  return ok({ id, tone: tone.value, body });
}

function parseItems<T>(value: unknown, field: string, parseOne: (item: unknown) => ParseResult<T>, errors: string[]): T[] | undefined {
  if (!Array.isArray(value)) {
    errors.push(`${field} is required`);
    return undefined;
  }
  const items: T[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const parsed = parseOne(value[index]);
    if (!parsed.ok) {
      for (const error of parsed.errors) {
        errors.push(`${field} ${index + 1}: ${error}`);
      }
    } else {
      items.push(parsed.value);
    }
  }
  return items;
}

function uniqueIds(ids: readonly string[], field: string, errors: string[]): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      errors.push(`${field} id is duplicated`);
      return;
    }
    seen.add(id);
  }
}

export function parseProduction(value: unknown): ParseResult<Production> {
  if (!isRecord(value)) {
    return fail('production must be an object');
  }
  if (containsCardNumber(value)) {
    return fail('production contains a card number');
  }
  const errors: string[] = [];
  rejectKeys(
    value,
    [
      'id',
      'version',
      'partyId',
      'title',
      'dateStart',
      'city',
      'venueName',
      'brand',
      'socialDefaultDesigner',
      'status',
      'currency',
      'budgetCents',
      'ticketGoal',
      'ticketing',
      'ticketsSold',
      'attendance',
      'mark',
      'source',
      'note',
      'wallets',
      'stages',
      'artistBookings',
      'lines',
      'tasks',
      'scenarios',
      'travel',
      'logisticsItems',
      'runs',
      'debrief',
      'createdAt',
      'updatedAt',
    ],
    errors,
  );
  const id = requiredId(value, errors);
  const version = cents(value, 'version', errors, 1);
  const partyId = text(value, 'partyId', errors, false);
  const title = text(value, 'title', errors, true);
  const dateStart = text(value, 'dateStart', errors, true);
  const city = text(value, 'city', errors, false);
  const venueName = text(value, 'venueName', errors, false);
  const brand = parseEnum(value.brand, productionBrands, 'brand');
  const socialDefaultDesigner = text(value, 'socialDefaultDesigner', errors, false);
  if (socialDefaultDesigner && socialDefaultDesigner.length > 80) errors.push('socialDefaultDesigner is too long');
  const status = parseEnum(value.status, productionStatuses, 'status');
  const currency = parseEnum(value.currency, productionCurrencies, 'currency');
  const source = parseEnum(value.source, productionSources, 'source');
  if (!brand.ok) {
    errors.push(...brand.errors);
  }
  if (!status.ok) {
    errors.push(...status.errors);
  }
  if (!currency.ok) {
    errors.push(...currency.errors);
  }
  if (!source.ok) {
    errors.push(...source.errors);
  }
  const budgetCents = cents(value, 'budgetCents', errors, 0);
  const ticketGoal = cents(value, 'ticketGoal', errors, 0);
  const ticketing = value.ticketing === undefined ? undefined : parseEnum(value.ticketing, ticketingSources, 'ticketing');
  if (ticketing !== undefined && !ticketing.ok) {
    errors.push(...ticketing.errors);
  }
  const ticketsSold = optionalCents(value, 'ticketsSold', errors);
  const attendance = optionalCents(value, 'attendance', errors);
  const markValue = value.mark;
  const mark = markValue === '' || markValue === 'A' || markValue === 'C' || markValue === 'S' ? markValue : undefined;
  if (mark === undefined) {
    errors.push('mark is not allowed');
  }
  const note = text(value, 'note', errors, false);
  const createdAt = text(value, 'createdAt', errors, true);
  const updatedAt = text(value, 'updatedAt', errors, true);
  if (dateStart !== undefined && !/^\d{4}-\d{2}-\d{2}/.test(dateStart)) {
    errors.push('dateStart is not allowed');
  }
  const wallets = parseItems(value.wallets, 'wallets', parseWallet, errors);
  const stages = parseItems(value.stages, 'stages', parseStage, errors);
  const artistBookings = value.artistBookings === undefined ? [] : parseItems(value.artistBookings, 'artistBookings', parseArtistBooking, errors);
  if (artistBookings) uniqueIds(artistBookings.map((booking) => booking.id), 'artistBookings', errors);
  const lines = parseItems(value.lines, 'lines', parseLine, errors);
  const tasks = parseItems(value.tasks, 'tasks', parseTask, errors);
  const scenarios = parseItems(value.scenarios, 'scenarios', parseScenario, errors);
  const travel = parseItems(value.travel, 'travel', parseTravel, errors);
  const logisticsItems = value.logisticsItems === undefined ? [] : parseItems(value.logisticsItems, 'logisticsItems', parseArtistLogistics, errors);
  if (logisticsItems) uniqueIds(logisticsItems.map((item) => item.id), 'logisticsItems', errors);
  const runs = parseItems(value.runs, 'runs', parseRun, errors);
  const debrief = parseItems(value.debrief, 'debrief', parseDebrief, errors);
  if (wallets !== undefined) {
    uniqueIds(
      wallets.map((wallet) => wallet.id),
      'wallets',
      errors,
    );
    for (const seed of seedWalletIds) {
      if (!wallets.some((wallet) => wallet.id === seed)) {
        errors.push(`${seed} wallet is required`);
      }
    }
  }
  if (lines !== undefined && wallets !== undefined) {
    const known = new Set(wallets.map((wallet) => wallet.id));
    for (const line of lines) {
      if (!known.has(line.walletId) || (line.counterWalletId !== undefined && !known.has(line.counterWalletId))) {
        errors.push('wallet is unknown');
      }
    }
  }
  if (logisticsItems !== undefined && tasks !== undefined && wallets !== undefined && artistBookings !== undefined) {
    const walletsKnown = new Set(wallets.map((wallet) => wallet.id));
    const tasksKnown = new Set(tasks.map((task) => task.id));
    const bookingsKnown = new Set(artistBookings.map((booking) => booking.id));
    const linkedTasks = new Set<string>();
    for (const item of logisticsItems) {
      if (!walletsKnown.has(item.ownerWalletId)) errors.push('wallet is unknown');
      if (!tasksKnown.has(item.taskId) || linkedTasks.has(item.taskId)) errors.push('logistics task is unknown');
      linkedTasks.add(item.taskId);
      if (item.bookingId !== undefined && !bookingsKnown.has(item.bookingId)) errors.push('artist booking is unknown');
    }
  }
  if (tasks !== undefined && wallets !== undefined) {
    const known = new Set(wallets.map((wallet) => wallet.id));
    for (const task of tasks) {
      if (!known.has(task.ownerWalletId)) {
        errors.push('wallet is unknown');
      }
    }
  }
  if (
    id === undefined ||
    version === undefined ||
    title === undefined ||
    dateStart === undefined ||
    city === undefined ||
    venueName === undefined ||
    !brand.ok ||
    !status.ok ||
    !currency.ok ||
    !source.ok ||
    budgetCents === undefined ||
    ticketGoal === undefined ||
    mark === undefined ||
    note === undefined ||
    createdAt === undefined ||
    updatedAt === undefined ||
    wallets === undefined ||
    stages === undefined ||
    lines === undefined ||
    tasks === undefined ||
    scenarios === undefined ||
    travel === undefined ||
    logisticsItems === undefined ||
    runs === undefined ||
    debrief === undefined
  ) {
    return fail(errors.length > 0 ? errors : 'production was not accepted');
  }
  const parsed: Production = {
    id,
    version,
    ...(partyId === undefined || partyId === '' ? {} : { partyId }),
    title,
    dateStart,
    city,
    venueName,
    brand: brand.value,
    ...(socialDefaultDesigner ? { socialDefaultDesigner } : {}),
    status: status.value,
    currency: currency.value,
    budgetCents,
    ticketGoal,
    ...(ticketing?.ok ? { ticketing: ticketing.value } : {}),
    ...(ticketsSold === undefined ? {} : { ticketsSold }),
    ...(attendance === undefined ? {} : { attendance }),
    mark,
    source: source.value,
    note,
    wallets,
    stages,
    ...(artistBookings?.length ? { artistBookings } : {}),
    lines,
    tasks,
    scenarios,
    travel,
    ...(logisticsItems.length ? { logisticsItems } : {}),
    runs,
    debrief,
    createdAt,
    updatedAt,
  };
  return finish(errors, parsed);
}

function lineAmount(line: MoneyLine, mode: 'forecast' | 'real'): number {
  if (mode === 'real') {
    return line.actualCents ?? 0;
  }
  if (line.forecastCents !== undefined) {
    return line.forecastCents;
  }
  return line.actualCents ?? 0;
}

export function ticketsToCover(gapCents: number, priceCents: number): number | undefined {
  if (!Number.isInteger(gapCents) || !Number.isInteger(priceCents) || priceCents <= 0) {
    return undefined;
  }
  if (gapCents <= 0) {
    return 0;
  }
  return Math.ceil(gapCents / priceCents);
}

export function settleShow(production: Production): ShowSettlement {
  let forecastOutCents = 0;
  let realOutCents = 0;
  let forecastInCents = 0;
  let realInCents = 0;
  const categories = costCategories.map((category) => ({ category, forecastCents: 0, realCents: 0 }));
  const wallets = production.wallets.map((wallet) => ({
    walletId: wallet.id,
    name: wallet.name,
    paidCents: 0,
    holdingCents: 0,
    transferInCents: 0,
    transferOutCents: 0,
    balanceCents: 0,
  }));
  const walletAt = (id: string) => wallets.find((wallet) => wallet.walletId === id);
  for (const line of production.lines) {
    const forecast = lineAmount(line, 'forecast');
    const real = lineAmount(line, 'real');
    if (line.kind === 'outflow') {
      forecastOutCents += forecast;
      realOutCents += real;
      const category = categories.find((item) => item.category === line.category);
      if (category) {
        category.forecastCents += forecast;
        category.realCents += real;
      }
      const payer = walletAt(line.walletId);
      if (payer) {
        payer.paidCents += real;
      }
    } else if (line.kind === 'inflow') {
      forecastInCents += forecast;
      realInCents += real;
      const holder = walletAt(line.walletId);
      if (holder) {
        holder.holdingCents += real;
      }
    } else {
      const sender = walletAt(line.walletId);
      const receiver = line.counterWalletId === undefined ? undefined : walletAt(line.counterWalletId);
      if (sender) {
        sender.transferOutCents += real;
      }
      if (receiver) {
        receiver.transferInCents += real;
      }
    }
  }
  for (const wallet of wallets) {
    wallet.balanceCents = wallet.holdingCents + wallet.transferInCents - wallet.paidCents - wallet.transferOutCents;
  }
  return {
    forecastOutCents,
    realOutCents,
    forecastInCents,
    realInCents,
    forecastResultCents: forecastInCents - forecastOutCents,
    realResultCents: realInCents - realOutCents,
    categories: categories.filter((category) => category.forecastCents !== 0 || category.realCents !== 0),
    wallets,
  };
}

export function scenarioTotals(scenario: TicketScenario): ScenarioTotals {
  let heads = 0;
  let paidHeads = 0;
  let cents = 0;
  for (const lot of scenario.lots) {
    heads += lot.quantity;
    if (!lot.free) {
      paidHeads += lot.quantity;
      cents += lot.quantity * lot.priceCents;
    }
  }
  return { heads, paidHeads, cents };
}

export function duplicateShow(source: Production, id: string, now: string): Production {
  const stages = source.stages.map((stage, index) => ({
    id: `${id}-stage-${index + 1}`,
    name: stage.name,
    ...(stage.endsAt ? { endsAt: stage.endsAt } : {}),
    slots: [],
  }));
  const scenarios = source.scenarios.map((scenario, index) => ({
    id: `${id}-scenario-${index + 1}`,
    name: scenario.name,
    kind: scenario.kind,
    lots: scenario.lots.map((lot, lotIndex) => ({
      id: `${id}-lot-${index + 1}-${lotIndex + 1}`,
      name: lot.name,
      priceCents: lot.priceCents,
      priceWithFeeCents: lot.priceWithFeeCents,
      quantity: 0,
      free: lot.free,
    })),
  }));
  const parsed = parseProduction({
    id,
    version: 1,
    title: source.title,
    dateStart: source.dateStart,
    city: source.city,
    venueName: source.venueName,
    brand: source.brand,
    status: 'planning',
    currency: source.currency,
    budgetCents: source.budgetCents,
    ticketGoal: source.ticketGoal,
    mark: '',
    source: 'app',
    note: '',
    wallets: seedWallets(),
    stages,
    lines: [],
    tasks: [],
    scenarios: scenarios.length > 0 ? scenarios : [{ id: `${id}-scenario-1`, name: 'Real', kind: 'actual', lots: [] }],
    travel: [],
    runs: [],
    debrief: [],
    createdAt: now,
    updatedAt: now,
  });
  if (!parsed.ok) {
    throw new Error(parsed.errors.join('; '));
  }
  return parsed.value;
}

export function prefillActualQuantities(production: Production, soldByName: Readonly<Record<string, number>>): Production {
  return {
    ...production,
    scenarios: production.scenarios.map((scenario) => {
      if (scenario.kind !== 'actual') {
        return scenario;
      }
      return {
        ...scenario,
        lots: scenario.lots.map((lot) => {
          const sold = soldByName[lot.name.trim().toLowerCase()];
          if (sold === undefined || !Number.isInteger(sold) || sold < 0) {
            return lot;
          }
          return { ...lot, quantity: sold };
        }),
      };
    }),
  };
}

export function emptyProduction(input: {
  id: string;
  title: string;
  dateStart: string;
  city: string;
  venueName: string;
  currency: ProductionCurrency;
  brand: ProductionBrand;
  partyId?: string;
  now: string;
}): Production {
  const parsed = parseProduction({
    id: input.id,
    version: 1,
    ...(input.partyId ? { partyId: input.partyId } : {}),
    title: input.title,
    dateStart: input.dateStart,
    city: input.city,
    venueName: input.venueName,
    brand: input.brand,
    status: 'planning',
    currency: input.currency,
    budgetCents: 0,
    ticketGoal: 0,
    mark: '',
    source: 'app',
    note: '',
    wallets: seedWallets(),
    stages: [],
    lines: [],
    tasks: [],
    scenarios: [{ id: `${input.id}-real`, name: 'Real', kind: 'actual', lots: [] }],
    travel: [],
    runs: [],
    debrief: [],
    createdAt: input.now,
    updatedAt: input.now,
  });
  if (!parsed.ok) {
    throw new Error(parsed.errors.join('; '));
  }
  return parsed.value;
}

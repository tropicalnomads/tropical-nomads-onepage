import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  costCategories,
  logisticsKinds,
  decideAccess,
  debriefTones,
  duplicateShow,
  emptyProduction,
  linkCrewWallets,
  moneyChannels,
  parseArtistBooking,
  parseProduction,
  prefillActualQuantities,
  productionBrands,
  productionCurrencies,
  productionFromOverview,
  productionMarks,
  productionStatuses,
  productionsFromWorkbook,
  scenarioKinds,
  taskStatuses,
  type ArtistBookingFile,
  type CostCategory,
  type LogisticsKind,
  type DebriefTone,
  type MoneyLine,
  type Profile,
  type Production,
  type ProductionBrand,
  type ProductionCurrency,
  type ProductionMark,
  type ProductionStatus,
  type Role,
  type ScenarioKind,
  type TaskStatus,
} from 'tropical-nomads-shared';
import { loadAccounts, loadActiveDesigner } from './accounts.ts';
import { usingDatabase } from './database.ts';
import { operationalDirectory } from './operational.ts';
import { sheetOverview } from './sheet-overview.ts';
import { deleteStoredProduction, insertStoredProduction, queueDatabase, readStoredActiveCrewAccounts, readStoredProduction, readStoredProductions, replaceStoredProductions, updateStoredProductionIfVersion } from './sql-store.ts';

export interface ProductionCaller {
  role: Role;
  actorId: string;
}

// Amplify cannot resolve the S3 client. A top-level import here turns every admin page that loads this module into a 500.
function loadObjectStore() {
  return import('./object-store.ts');
}

const changed = 'production was changed';
const rejected = 'production was not saved';
const denied = 'production is not allowed';

function assertAdmin(caller: ProductionCaller): void {
  const decision = decideAccess({ action: 'manage-production', role: caller.role, actorId: caller.actorId });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
}

function newId(): string {
  return randomBytes(8).toString('hex');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function cents(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return undefined;
  }
  return value;
}

function must<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error(rejected);
  }
  return value;
}

function fileOf(root: string): string {
  return join(root, 'productions.json');
}

function readJson(root: string): Production[] {
  const path = fileOf(root);
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
    if (!isRecord(parsed) || !Array.isArray(parsed.records)) {
      throw new Error(rejected);
    }
    return parsed.records.map((record) => {
      const production = parseProduction(record);
      if (!production.ok) {
        throw new Error(rejected);
      }
      return production.value;
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

function writeJson(root: string, records: readonly Production[]): void {
  const path = fileOf(root);
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify({ schemaVersion: 1, records }, null, 2)}\n`, 'utf8');
  renameSync(temporary, path);
}

async function linkedProductions(records: readonly Production[], root?: string): Promise<Production[]> {
  if (records.length === 0) return [];
  let profiles: Pick<Profile, 'sub' | 'email' | 'username' | 'status'>[] = [];
  try {
    profiles = usingDatabase(root) ? await readStoredActiveCrewAccounts() : (await loadAccounts(root)).profiles;
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
      throw error;
    }
  }
  return records.map((production) => ({
    ...production,
    wallets: linkCrewWallets(production.wallets, profiles),
  }));
}

async function readAll(root?: string): Promise<Production[]> {
  if (usingDatabase(root)) {
    const documents = await readStoredProductions();
    return linkedProductions(documents.map((document) => {
      const production = parseProduction(document);
      if (!production.ok) {
        throw new Error(rejected);
      }
      return production.value;
    }), root);
  }
  return linkedProductions(readJson(root ?? operationalDirectory()), root);
}

let jsonTail: Promise<void> = Promise.resolve();

function queueJson<T>(work: () => Promise<T>): Promise<T> {
  const run = jsonTail.then(work, work);
  jsonTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function bump(current: Production, draft: Production, now: string): Production {
  const parsed = parseProduction({
    ...draft,
    id: current.id,
    version: current.version + 1,
    createdAt: current.createdAt,
    updatedAt: now,
  });
  if (!parsed.ok) {
    throw new Error(rejected);
  }
  return parsed.value;
}

interface HeaderPatch {
  title?: string;
  dateStart?: string;
  city?: string;
  venueName?: string;
  brand?: ProductionBrand;
  status?: ProductionStatus;
  currency?: ProductionCurrency;
  budgetCents?: number;
  ticketGoal?: number;
  mark?: ProductionMark;
  note?: string;
}

type Command =
  | { type: 'header'; patch: HeaderPatch }
  | { type: 'add-line'; line: Omit<MoneyLine, 'id'> }
  | { type: 'remove-line'; lineId: string }
  | { type: 'set-expense-amount'; lineId: string; field: 'forecast' | 'actual'; cents: number | null }
  | { type: 'set-expense-detail'; lineId: string; field: 'description' | 'category' | 'walletId' | 'at' | 'hasInvoice'; value: string }
  | { type: 'add-task'; title: string; notes: string; ownerWalletId: string; status: TaskStatus; dueOn: string }
  | { type: 'set-task'; taskId: string; title: string; notes: string; ownerWalletId: string; status: TaskStatus; dueOn: string }
  | { type: 'launch-task'; taskId: string; category: CostCategory; actualCents: number; forecastCents?: number }
  | { type: 'add-stage'; name: string }
  | { type: 'rename-stage'; stageId: string; name: string }
  | { type: 'set-stage-end'; stageId: string; endsAt: string }
  | { type: 'add-slot'; stageId: string; startsAt: string; artistName: string; artistId: string; artistIds?: string[]; genre: string; country: string }
  | {
      type: 'save-slot';
      stageId: string;
      slotId: string;
      startsAt: string;
      artistName: string;
      artistId: string;
      artistIds?: string[];
      genre?: string;
      country: string;
      logistics: boolean;
      kit: boolean;
      posted: boolean;
    }
  | { type: 'remove-slot'; stageId: string; slotId: string }
  | { type: 'move-slot'; stageId: string; slotId: string; direction: 'up' | 'down' }
  | { type: 'reorder-slot'; stageId: string; slotId: string; toIndex: number }
  | { type: 'add-logistics'; artistName: string; bookingId: string; kind: LogisticsKind; detail: string; when: string; ownerWalletId: string }
  | { type: 'set-logistics'; logisticsId: string; artistName: string; bookingId: string; kind: LogisticsKind; detail: string; when: string; ownerWalletId: string }
  | { type: 'remove-logistics'; logisticsId: string }
  | { type: 'add-travel'; person: string; arrivesAt: string; departsAt: string; fromPlace: string; toPlace: string; stay: string }
  | { type: 'remove-travel'; travelId: string }
  | { type: 'add-run'; at: string; origin: string; destination: string }
  | { type: 'remove-run'; runId: string }
  | { type: 'add-scenario'; name: string; kind: ScenarioKind }
  | { type: 'add-lot'; scenarioId: string; name: string; priceCents: number; priceWithFeeCents: number; quantity: number; free: boolean }
  | { type: 'remove-lot'; scenarioId: string; lotId: string }
  | { type: 'prefill'; sold: Record<string, number> }
  | { type: 'add-wallet'; name: string }
  | { type: 'link-party'; partyId: string }
  | { type: 'add-debrief'; tone: DebriefTone; body: string }
  | { type: 'set-social-default-designer'; designer: string }
  | { type: 'set-crowd'; ticketing: 'platform' | 'external'; ticketsSold: number | null; attendance: number | null };

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

function lineFrom(value: unknown): Omit<MoneyLine, 'id'> {
  if (!isRecord(value)) {
    throw new Error(rejected);
  }
  const kind = value.kind;
  if (kind !== 'outflow' && kind !== 'inflow' && kind !== 'transfer') {
    throw new Error(rejected);
  }
  const walletId = text(value.walletId);
  const description = typeof value.description === 'string' ? value.description.trim() : '';
  const at = typeof value.at === 'string' ? value.at.trim() : '';
  const hasInvoice = value.hasInvoice === true;
  const forecastCents = value.forecastCents === undefined || value.forecastCents === '' ? undefined : must(cents(value.forecastCents));
  const actualCents = value.actualCents === undefined || value.actualCents === '' ? undefined : must(cents(value.actualCents));
  if (walletId === '') {
    throw new Error(rejected);
  }
  if (kind === 'outflow') {
    const category = must(oneOf(value.category, costCategories));
    if (forecastCents === undefined && actualCents === undefined) {
      throw new Error(rejected);
    }
    return {
      kind,
      walletId,
      category,
      description,
      at,
      hasInvoice,
      source: 'app',
      ...(forecastCents === undefined ? {} : { forecastCents }),
      ...(actualCents === undefined ? {} : { actualCents }),
    };
  }
  if (kind === 'inflow') {
    const channel = must(oneOf(value.channel, moneyChannels));
    return {
      kind,
      walletId,
      channel,
      description,
      at,
      hasInvoice,
      source: 'app',
      actualCents: must(actualCents),
      ...(forecastCents === undefined ? {} : { forecastCents }),
    };
  }
  const counterWalletId = text(value.counterWalletId);
  if (counterWalletId === '' || counterWalletId === walletId) {
    throw new Error(rejected);
  }
  return {
    kind,
    walletId,
    counterWalletId,
    description,
    at,
    hasInvoice,
    source: 'app',
    actualCents: must(actualCents),
  };
}

export function readProductionCommand(value: unknown): Command {
  if (!isRecord(value) || typeof value.type !== 'string') {
    throw new Error(rejected);
  }
  switch (value.type) {
    case 'header': {
      const patch: HeaderPatch = {};
      if (value.title !== undefined) {
        patch.title = text(value.title);
      }
      if (value.dateStart !== undefined) {
        patch.dateStart = text(value.dateStart);
      }
      if (value.city !== undefined) {
        patch.city = text(value.city);
      }
      if (value.venueName !== undefined) {
        patch.venueName = text(value.venueName);
      }
      if (value.brand !== undefined) {
        patch.brand = must(oneOf(value.brand, productionBrands));
      }
      if (value.status !== undefined) {
        patch.status = must(oneOf(value.status, productionStatuses));
      }
      if (value.currency !== undefined) {
        patch.currency = must(oneOf(value.currency, productionCurrencies));
      }
      if (value.budgetCents !== undefined) {
        patch.budgetCents = must(cents(value.budgetCents));
      }
      if (value.ticketGoal !== undefined) {
        patch.ticketGoal = must(cents(value.ticketGoal));
      }
      if (value.mark !== undefined) {
        patch.mark = must(oneOf(value.mark, productionMarks));
      }
      if (value.note !== undefined) {
        patch.note = typeof value.note === 'string' ? value.note.trim() : '';
      }
      return { type: 'header', patch };
    }
    case 'add-line':
      return { type: 'add-line', line: lineFrom(value.line) };
    case 'remove-line':
      return { type: 'remove-line', lineId: text(value.lineId) };
    case 'set-expense-amount': {
      const amountField = value.field === 'forecast' || value.field === 'actual' ? value.field : undefined;
      if (!amountField || text(value.lineId) === '') throw new Error(rejected);
      return { type: 'set-expense-amount', lineId: text(value.lineId), field: amountField, cents: value.cents === null ? null : must(cents(value.cents)) };
    }
    case 'set-expense-detail': {
      const detailField = value.field === 'description' || value.field === 'category' || value.field === 'walletId' || value.field === 'at' || value.field === 'hasInvoice' ? value.field : undefined;
      const detail = text(value.value);
      if (!detailField || text(value.lineId) === '') throw new Error(rejected);
      if (detailField === 'description' && detail === '') throw new Error(rejected);
      if (detailField === 'category' && !costCategories.includes(detail as CostCategory)) throw new Error(rejected);
      if (detailField === 'at' && detail !== '') {
        const parsed = new Date(`${detail}T00:00:00Z`);
        if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(detail) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== detail) throw new Error(rejected);
      }
      if (detailField === 'hasInvoice' && detail !== 'true' && detail !== 'false') throw new Error(rejected);
      return { type: 'set-expense-detail', lineId: text(value.lineId), field: detailField, value: detail };
    }
    case 'add-task':
    case 'set-task': {
      const status = must(oneOf(value.status, taskStatuses));
      const ownerWalletId = text(value.ownerWalletId);
      const title = text(value.title);
      if (ownerWalletId === '' || title === '') {
        throw new Error(rejected);
      }
      const shared = {
        title,
        notes: typeof value.notes === 'string' ? value.notes.trim() : '',
        ownerWalletId,
        status,
        dueOn: text(value.dueOn),
      };
      return value.type === 'add-task' ? { type: 'add-task', ...shared } : { type: 'set-task', taskId: text(value.taskId), ...shared };
    }
    case 'launch-task': {
      const forecastCents = value.forecastCents === undefined ? undefined : cents(value.forecastCents);
      return {
        type: 'launch-task',
        taskId: text(value.taskId),
        category: must(oneOf(value.category, costCategories)),
        actualCents: must(cents(value.actualCents)),
        ...(forecastCents === undefined ? {} : { forecastCents }),
      };
    }
    case 'add-stage':
      return { type: 'add-stage', name: text(value.name) };
    case 'rename-stage':
      return { type: 'rename-stage', stageId: text(value.stageId), name: text(value.name) };
    case 'set-stage-end':
      return { type: 'set-stage-end', stageId: text(value.stageId), endsAt: text(value.endsAt) };
    case 'add-slot':
      return {
        type: 'add-slot',
        stageId: text(value.stageId),
        startsAt: text(value.startsAt),
        artistName: text(value.artistName),
        artistId: text(value.artistId),
        ...(Array.isArray(value.artistIds) ? { artistIds: value.artistIds.map(text) } : {}),
        genre: text(value.genre),
        country: text(value.country),
      };
    case 'save-slot':
      return {
        type: 'save-slot',
        stageId: text(value.stageId),
        slotId: text(value.slotId),
        startsAt: text(value.startsAt),
        artistName: text(value.artistName),
        artistId: text(value.artistId),
        ...(Array.isArray(value.artistIds) ? { artistIds: value.artistIds.map(text) } : {}),
        ...(value.genre === undefined ? {} : { genre: text(value.genre) }),
        country: text(value.country),
        logistics: value.logistics === true,
        kit: value.kit === true,
        posted: value.posted === true,
      };
    case 'remove-slot':
      return { type: 'remove-slot', stageId: text(value.stageId), slotId: text(value.slotId) };
    case 'move-slot':
      return {
        type: 'move-slot',
        stageId: text(value.stageId),
        slotId: text(value.slotId),
        direction: value.direction === 'down' ? 'down' : 'up',
      };
    case 'reorder-slot': {
      if (typeof value.toIndex !== 'number' || !Number.isInteger(value.toIndex) || value.toIndex < 0) {
        throw new Error(rejected);
      }
      return { type: 'reorder-slot', stageId: text(value.stageId), slotId: text(value.slotId), toIndex: value.toIndex };
    }
    case 'add-logistics':
    case 'set-logistics':
      return {
        ...(value.type === 'set-logistics' ? { type: 'set-logistics' as const, logisticsId: text(value.logisticsId) } : { type: 'add-logistics' as const }),
        ...logisticsFrom(value),
      };
    case 'remove-logistics':
      return { type: 'remove-logistics', logisticsId: text(value.logisticsId) };
    case 'add-travel':
      return {
        type: 'add-travel',
        person: text(value.person),
        arrivesAt: text(value.arrivesAt),
        departsAt: text(value.departsAt),
        fromPlace: text(value.fromPlace),
        toPlace: text(value.toPlace),
        stay: text(value.stay),
      };
    case 'remove-travel':
      return { type: 'remove-travel', travelId: text(value.travelId) };
    case 'add-run':
      return { type: 'add-run', at: text(value.at), origin: text(value.origin), destination: text(value.destination) };
    case 'remove-run':
      return { type: 'remove-run', runId: text(value.runId) };
    case 'add-scenario':
      return { type: 'add-scenario', name: text(value.name), kind: must(oneOf(value.kind, scenarioKinds)) };
    case 'add-lot':
      return {
        type: 'add-lot',
        scenarioId: text(value.scenarioId),
        name: text(value.name),
        priceCents: must(cents(value.priceCents)),
        priceWithFeeCents: must(cents(value.priceWithFeeCents)),
        quantity: must(cents(value.quantity)),
        free: value.free === true,
      };
    case 'remove-lot':
      return { type: 'remove-lot', scenarioId: text(value.scenarioId), lotId: text(value.lotId) };
    case 'prefill': {
      if (!isRecord(value.sold)) {
        throw new Error(rejected);
      }
      const sold: Record<string, number> = {};
      for (const [name, quantity] of Object.entries(value.sold)) {
        const amount = cents(quantity);
        if (amount === undefined) {
          throw new Error(rejected);
        }
        sold[name.trim().toLowerCase()] = amount;
      }
      return { type: 'prefill', sold };
    }
    case 'add-wallet':
      return { type: 'add-wallet', name: text(value.name) };
    case 'link-party':
      return { type: 'link-party', partyId: text(value.partyId) };
    case 'add-debrief':
      return { type: 'add-debrief', tone: must(oneOf(value.tone, debriefTones)), body: text(value.body) };
    case 'set-social-default-designer': {
      if (typeof value.designer !== 'string' || value.designer.trim().length > 80) throw new Error(rejected);
      return { type: 'set-social-default-designer', designer: value.designer.trim() };
    }
    case 'set-crowd': {
      const ticketing = value.ticketing === 'platform' || value.ticketing === 'external' ? value.ticketing : undefined;
      if (ticketing === undefined) {
        throw new Error(rejected);
      }
      const count = (field: 'ticketsSold' | 'attendance'): number | null => {
        if (value[field] === null) {
          return null;
        }
        return must(cents(value[field]));
      };
      return { type: 'set-crowd', ticketing, ticketsSold: count('ticketsSold'), attendance: count('attendance') };
    }
    default:
      throw new Error(rejected);
  }
}

const logisticsLabels: Record<LogisticsKind, string> = {
  pickup: 'Pickup', dropoff: 'Drop-off', stay: 'Stay', flight: 'Flight', other: 'Logistics',
};

function logisticsFrom(value: Record<string, unknown>) {
  const when = text(value.when);
  if (when !== '' && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) throw new Error(rejected);
  const artistName = text(value.artistName);
  const ownerWalletId = text(value.ownerWalletId);
  if (artistName === '' || ownerWalletId === '') throw new Error(rejected);
  return {
    artistName,
    bookingId: text(value.bookingId),
    kind: must(oneOf(value.kind, logisticsKinds)),
    detail: text(value.detail),
    when,
    ownerWalletId,
  };
}

function logisticsTask(item: { kind: LogisticsKind; artistName: string; detail: string; when: string; ownerWalletId: string }, id: string) {
  const dueOn = item.when.slice(0, 10);
  return {
    id,
    title: `${logisticsLabels[item.kind]} · ${item.artistName}`,
    notes: item.detail,
    ownerWalletId: item.ownerWalletId,
    status: 'open' as const,
    ...(dueOn ? { dueOn } : {}),
  };
}

function knownWallet(production: Production, walletId: string): boolean {
  return production.wallets.some((wallet) => wallet.id === walletId);
}

export function applyProductionCommand(current: Production, command: Command, now: string): Production {
  const draft: Production = {
    ...current,
    wallets: current.wallets.map((wallet) => ({ ...wallet })),
    stages: current.stages.map((stage) => ({ ...stage, slots: stage.slots.map((slot) => ({ ...slot })) })),
    lines: current.lines.map((line) => ({ ...line })),
    tasks: current.tasks.map((task) => ({ ...task })),
    scenarios: current.scenarios.map((scenario) => ({ ...scenario, lots: scenario.lots.map((lot) => ({ ...lot })) })),
    travel: current.travel.map((leg) => ({ ...leg })),
    logisticsItems: current.logisticsItems?.map((item) => ({ ...item })),
    runs: current.runs.map((run) => ({ ...run })),
    debrief: current.debrief.map((note) => ({ ...note })),
  };
  switch (command.type) {
    case 'header': {
      if (command.patch.title !== undefined && command.patch.title !== '') {
        draft.title = command.patch.title;
      }
      if (command.patch.dateStart !== undefined && /^\d{4}-\d{2}-\d{2}/.test(command.patch.dateStart)) {
        draft.dateStart = command.patch.dateStart;
      }
      if (command.patch.city !== undefined) {
        draft.city = command.patch.city;
      }
      if (command.patch.venueName !== undefined) {
        draft.venueName = command.patch.venueName;
      }
      if (command.patch.brand !== undefined) {
        draft.brand = command.patch.brand;
      }
      if (command.patch.status !== undefined) {
        draft.status = command.patch.status;
      }
      if (command.patch.currency !== undefined) {
        draft.currency = command.patch.currency;
      }
      if (command.patch.budgetCents !== undefined) {
        draft.budgetCents = command.patch.budgetCents;
      }
      if (command.patch.ticketGoal !== undefined) {
        draft.ticketGoal = command.patch.ticketGoal;
      }
      if (command.patch.mark !== undefined) {
        draft.mark = command.patch.mark;
      }
      if (command.patch.note !== undefined) {
        draft.note = command.patch.note;
      }
      break;
    }
    case 'add-line': {
      if (!knownWallet(draft, command.line.walletId) || (command.line.counterWalletId !== undefined && !knownWallet(draft, command.line.counterWalletId))) {
        throw new Error(rejected);
      }
      draft.lines = [...draft.lines, { ...command.line, id: newId() }];
      break;
    }
    case 'set-expense-amount': {
      let found = false;
      draft.lines = draft.lines.map((line) => {
        if (line.id !== command.lineId || line.kind !== 'outflow') return line;
        found = true;
        const next = { ...line };
        if (command.field === 'forecast') {
          if (command.cents === null) delete next.forecastCents;
          else next.forecastCents = command.cents;
        } else if (command.field === 'actual') {
          if (command.cents === null) delete next.actualCents;
          else next.actualCents = command.cents;
        } else {
          const unexpected: never = command.field;
          throw new Error(rejected + String(unexpected));
        }
        if (next.forecastCents === undefined && next.actualCents === undefined) throw new Error(rejected);
        return next;
      });
      if (!found) throw new Error(rejected);
      break;
    }
    case 'set-expense-detail': {
      if (command.field === 'walletId' && !knownWallet(draft, command.value)) throw new Error(rejected);
      let found = false;
      draft.lines = draft.lines.map((line) => {
        if (line.id !== command.lineId || line.kind !== 'outflow') return line;
        found = true;
        if (command.field === 'description') return { ...line, description: command.value };
        if (command.field === 'category') return { ...line, category: must(oneOf(command.value, costCategories)) };
        if (command.field === 'walletId') return { ...line, walletId: command.value };
        if (command.field === 'at') return { ...line, at: command.value };
        if (command.field === 'hasInvoice') return { ...line, hasInvoice: command.value === 'true' };
        const unexpected: never = command.field;
        throw new Error(rejected + String(unexpected));
      });
      if (!found) throw new Error(rejected);
      break;
    }
    case 'remove-line': {
      draft.lines = draft.lines.filter((line) => line.id !== command.lineId);
      draft.tasks = draft.tasks.map((task) =>
        task.lineId === command.lineId ? { ...task, status: 'to_pay', lineId: undefined } : task,
      );
      break;
    }
    case 'add-task': {
      if (!knownWallet(draft, command.ownerWalletId)) {
        throw new Error(rejected);
      }
      draft.tasks = [
        ...draft.tasks,
        {
          id: newId(),
          title: command.title,
          notes: command.notes,
          ownerWalletId: command.ownerWalletId,
          status: command.status,
          ...(command.dueOn === '' ? {} : { dueOn: command.dueOn }),
        },
      ];
      break;
    }
    case 'set-task': {
      if (!knownWallet(draft, command.ownerWalletId)) {
        throw new Error(rejected);
      }
      draft.tasks = draft.tasks.map((task) => {
        if (task.id !== command.taskId) {
          return task;
        }
        return {
          id: task.id,
          title: command.title,
          notes: command.notes,
          ownerWalletId: command.ownerWalletId,
          status: command.status,
          ...(task.lineId === undefined ? {} : { lineId: task.lineId }),
          ...(command.dueOn === '' ? {} : { dueOn: command.dueOn }),
        };
      });
      break;
    }
    case 'launch-task': {
      const task = draft.tasks.find((item) => item.id === command.taskId);
      if (!task || task.status !== 'to_pay' || task.lineId !== undefined) {
        throw new Error(rejected);
      }
      const lineId = newId();
      draft.lines = [
        ...draft.lines,
        {
          id: lineId,
          kind: 'outflow',
          walletId: task.ownerWalletId,
          category: command.category,
          description: task.title,
          at: now.slice(0, 10),
          hasInvoice: false,
          source: 'app',
          actualCents: command.actualCents,
          ...(command.forecastCents === undefined ? {} : { forecastCents: command.forecastCents }),
          taskId: task.id,
        },
      ];
      draft.tasks = draft.tasks.map((item) => (item.id === task.id ? { ...item, status: 'done', lineId } : item));
      break;
    }
    case 'add-stage': {
      if (command.name === '') {
        throw new Error(rejected);
      }
      draft.stages = [...draft.stages, { id: newId(), name: command.name, slots: [] }];
      break;
    }
    case 'rename-stage': {
      if (command.name === '') {
        throw new Error(rejected);
      }
      draft.stages = draft.stages.map((stage) => (stage.id === command.stageId ? { ...stage, name: command.name } : stage));
      break;
    }
    case 'set-stage-end': {
      if (command.endsAt !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(command.endsAt)) {
        throw new Error(rejected);
      }
      let found = false;
      draft.stages = draft.stages.map((stage) => {
        if (stage.id !== command.stageId) {
          return stage;
        }
        found = true;
        const { endsAt: previousEnd, ...rest } = stage;
        void previousEnd;
        return command.endsAt === '' ? rest : { ...rest, endsAt: command.endsAt };
      });
      if (!found) {
        throw new Error(rejected);
      }
      break;
    }
    case 'add-slot': {
      draft.stages = draft.stages.map((stage) =>
        stage.id === command.stageId
          ? {
              ...stage,
              slots: [
                ...stage.slots,
                {
                  id: newId(),
                  startsAt: command.startsAt,
                  artistName: command.artistName,
                  genre: command.genre,
                  country: command.country,
                  logistics: false,
                  kit: false,
                  posted: false,
                  ...(command.artistId === '' ? {} : { artistId: command.artistId }),
                  ...(command.artistIds?.some(Boolean) ? { artistIds: command.artistIds } : {}),
                },
              ],
            }
          : stage,
      );
      break;
    }
    case 'save-slot': {
      draft.stages = draft.stages.map((stage) =>
        stage.id === command.stageId
          ? {
              ...stage,
              slots: stage.slots.map((slot) => {
                if (slot.id !== command.slotId) {
                  return slot;
                }
                const { artistId: previousArtistId, artistIds: previousArtistIds, ...rest } = slot;
                const normalizeB2b = (name: string) => name.replace(/\s+b2b\s+/gi, ' b2b ');
                const sameAct = normalizeB2b(slot.artistName) === normalizeB2b(command.artistName);
                const artistIds = command.artistIds ?? (sameAct ? previousArtistIds : undefined);
                const artistId = command.artistId || (command.artistIds === undefined && sameAct ? previousArtistId : undefined);
                return {
                  ...rest,
                  startsAt: command.startsAt,
                  artistName: command.artistName,
                  genre: command.genre ?? (sameAct ? slot.genre : ''),
                  country: command.country,
                  logistics: command.logistics,
                  kit: command.kit,
                  posted: command.posted,
                  ...(artistId ? { artistId } : {}),
                  ...(artistIds?.some(Boolean) ? { artistIds } : {}),
                };
              }),
            }
          : stage,
      );
      break;
    }
    case 'remove-slot': {
      draft.stages = draft.stages.map((stage) =>
        stage.id === command.stageId ? { ...stage, slots: stage.slots.filter((slot) => slot.id !== command.slotId) } : stage,
      );
      break;
    }
    case 'move-slot': {
      draft.stages = draft.stages.map((stage) => {
        if (stage.id !== command.stageId) {
          return stage;
        }
        const index = stage.slots.findIndex((slot) => slot.id === command.slotId);
        const neighbor = command.direction === 'up' ? index - 1 : index + 1;
        if (index < 0 || neighbor < 0 || neighbor >= stage.slots.length) {
          return stage;
        }
        const currentSlot = stage.slots[index];
        const otherSlot = stage.slots[neighbor];
        if (!currentSlot || !otherSlot) {
          return stage;
        }
        const slots = stage.slots.slice();
        slots[index] = { ...otherSlot, id: currentSlot.id, startsAt: currentSlot.startsAt };
        slots[neighbor] = { ...currentSlot, id: otherSlot.id, startsAt: otherSlot.startsAt };
        return { ...stage, slots };
      });
      break;
    }
    case 'reorder-slot': {
      let found = false;
      draft.stages = draft.stages.map((stage) => {
        if (stage.id !== command.stageId) {
          return stage;
        }
        const index = stage.slots.findIndex((slot) => slot.id === command.slotId);
        if (index < 0 || command.toIndex >= stage.slots.length) {
          return stage;
        }
        found = true;
        if (index === command.toIndex) {
          return stage;
        }
        const placed = stage.slots.map((slot) => ({ ...slot }));
        const artist = placed[index];
        if (!artist) {
          return stage;
        }
        placed.splice(index, 1);
        placed.splice(command.toIndex, 0, artist);
        return {
          ...stage,
          slots: stage.slots.map((slot, slotIndex) => {
            const next = placed[slotIndex];
            return next ? { ...next, id: slot.id, startsAt: slot.startsAt } : slot;
          }),
        };
      });
      if (!found) {
        throw new Error(rejected);
      }
      break;
    }
    case 'add-logistics':
    case 'set-logistics': {
      if (!knownWallet(draft, command.ownerWalletId)) throw new Error(rejected);
      const bookingId = command.bookingId;
      if (bookingId !== '' && !(draft.artistBookings ?? []).some((booking) => booking.id === bookingId)) throw new Error(rejected);
      const linked = {
        artistName: command.artistName, kind: command.kind, detail: command.detail, when: command.when, ownerWalletId: command.ownerWalletId,
        ...(bookingId ? { bookingId } : {}),
      };
      if (command.type === 'add-logistics') {
        const taskId = newId();
        draft.tasks = [...draft.tasks, logisticsTask(command, taskId)];
        draft.logisticsItems = [...(draft.logisticsItems ?? []), { ...linked, id: newId(), taskId }];
        break;
      }
      const currentItem = (draft.logisticsItems ?? []).find((item) => item.id === command.logisticsId);
      const task = draft.tasks.find((item) => item.id === currentItem?.taskId);
      if (!currentItem || !task) throw new Error(rejected);
      draft.logisticsItems = (draft.logisticsItems ?? []).map((item) => item.id === currentItem.id ? { ...linked, id: item.id, taskId: item.taskId } : item);
      draft.tasks = draft.tasks.map((item) => item.id === task.id ? { ...logisticsTask(command, item.id), status: item.status, ...(item.lineId ? { lineId: item.lineId } : {}) } : item);
      break;
    }
    case 'remove-logistics': {
      const currentItem = (draft.logisticsItems ?? []).find((item) => item.id === command.logisticsId);
      if (!currentItem) throw new Error(rejected);
      const task = draft.tasks.find((item) => item.id === currentItem.taskId);
      draft.logisticsItems = (draft.logisticsItems ?? []).filter((item) => item.id !== currentItem.id);
      if (task && task.lineId === undefined) draft.tasks = draft.tasks.filter((item) => item.id !== task.id);
      break;
    }
    case 'add-travel': {
      if (command.person === '') {
        throw new Error(rejected);
      }
      draft.travel = [
        ...draft.travel,
        {
          id: newId(),
          person: command.person,
          arrivesAt: command.arrivesAt,
          departsAt: command.departsAt,
          fromPlace: command.fromPlace,
          toPlace: command.toPlace,
          stay: command.stay,
        },
      ];
      break;
    }
    case 'remove-travel':
      draft.travel = draft.travel.filter((leg) => leg.id !== command.travelId);
      break;
    case 'add-run': {
      if (command.origin === '' || command.destination === '') {
        throw new Error(rejected);
      }
      draft.runs = [...draft.runs, { id: newId(), at: command.at, origin: command.origin, destination: command.destination }];
      break;
    }
    case 'remove-run':
      draft.runs = draft.runs.filter((run) => run.id !== command.runId);
      break;
    case 'add-scenario': {
      if (command.name === '') {
        throw new Error(rejected);
      }
      draft.scenarios = [...draft.scenarios, { id: newId(), name: command.name, kind: command.kind, lots: [] }];
      break;
    }
    case 'add-lot': {
      if (command.name === '') {
        throw new Error(rejected);
      }
      draft.scenarios = draft.scenarios.map((scenario) =>
        scenario.id === command.scenarioId
          ? {
              ...scenario,
              lots: [
                ...scenario.lots,
                {
                  id: newId(),
                  name: command.name,
                  priceCents: command.priceCents,
                  priceWithFeeCents: command.priceWithFeeCents,
                  quantity: command.quantity,
                  free: command.free,
                },
              ],
            }
          : scenario,
      );
      break;
    }
    case 'remove-lot': {
      draft.scenarios = draft.scenarios.map((scenario) =>
        scenario.id === command.scenarioId ? { ...scenario, lots: scenario.lots.filter((lot) => lot.id !== command.lotId) } : scenario,
      );
      break;
    }
    case 'prefill':
      return bump(current, prefillActualQuantities(draft, command.sold), now);
    case 'add-wallet': {
      const id = command.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      if (id === '' || draft.wallets.some((wallet) => wallet.id === id)) {
        throw new Error(rejected);
      }
      draft.wallets = [...draft.wallets, { id, name: command.name, kind: 'other' }];
      break;
    }
    case 'link-party': {
      if (command.partyId === '') {
        throw new Error(rejected);
      }
      draft.partyId = command.partyId;
      break;
    }
    case 'add-debrief': {
      if (command.body === '') {
        throw new Error(rejected);
      }
      draft.debrief = [...draft.debrief, { id: newId(), tone: command.tone, body: command.body }];
      break;
    }
    case 'set-social-default-designer': {
      if (command.designer) draft.socialDefaultDesigner = command.designer;
      else delete draft.socialDefaultDesigner;
      break;
    }
    case 'set-crowd': {
      draft.ticketing = command.ticketing;
      if (command.ticketsSold === null) {
        delete draft.ticketsSold;
      } else {
        draft.ticketsSold = command.ticketsSold;
      }
      if (command.attendance === null) {
        delete draft.attendance;
      } else {
        draft.attendance = command.attendance;
      }
      break;
    }
    default: {
      const unexpected: never = command;
      throw new Error(rejected + String(unexpected));
    }
  }
  return bump(current, draft, now);
}

async function persistReplacement(root: string | undefined, records: readonly Production[]): Promise<void> {
  if (usingDatabase(root)) {
    await replaceStoredProductions(records);
    return;
  }
  writeJson(root ?? operationalDirectory(), records);
}

async function persistOne(root: string | undefined, previous: Production, next: Production): Promise<void> {
  if (usingDatabase(root)) {
    const saved = await updateStoredProductionIfVersion(next, previous.version);
    if (!saved) {
      throw new Error(changed);
    }
    return;
  }
  const directory = root ?? operationalDirectory();
  const records = readJson(directory);
  const index = records.findIndex((item) => item.id === previous.id);
  if (index < 0 || records[index]?.version !== previous.version) {
    throw new Error(changed);
  }
  const nextRecords = records.slice();
  nextRecords[index] = next;
  writeJson(directory, nextRecords);
}

export async function deletePartyProductions(partyId: string, root?: string): Promise<void> {
  const records = await readAll(root);
  const linked = records.filter((item) => item.partyId === partyId);
  if (linked.length === 0) {
    return;
  }
  if (usingDatabase(root)) {
    for (const item of linked) {
      await deleteStoredProduction(item.id);
    }
    return;
  }
  writeJson(root ?? operationalDirectory(), records.filter((item) => item.partyId !== partyId));
}

export async function listProductions(caller: ProductionCaller, root?: string): Promise<Production[]> {
  assertAdmin(caller);
  return readAll(root);
}

async function readOne(id: string, root?: string): Promise<Production | undefined> {
  if (!usingDatabase(root)) {
    return (await readAll(root)).find((item) => item.id === id);
  }
  const document = await readStoredProduction(id);
  if (document === undefined) {
    return undefined;
  }
  const production = parseProduction(document);
  if (!production.ok) {
    throw new Error(rejected);
  }
  return (await linkedProductions([production.value], root))[0];
}

export async function findProduction(caller: ProductionCaller, id: string, root?: string): Promise<Production | undefined> {
  assertAdmin(caller);
  return readOne(id, root);
}

export async function readProduction(caller: ProductionCaller, id: string, root?: string): Promise<Production> {
  const found = await findProduction(caller, id, root);
  if (!found) {
    throw new Error(rejected);
  }
  return found;
}

export async function commitCreateProduction(
  caller: ProductionCaller,
  input: {
    title: string;
    dateStart: string;
    city: string;
    venueName: string;
    currency: ProductionCurrency;
    brand: ProductionBrand;
    partyId?: string;
  },
  root?: string,
): Promise<Production> {
  assertAdmin(caller);
  if (input.title.trim() === '' || !/^\d{4}-\d{2}-\d{2}/.test(input.dateStart)) {
    throw new Error(rejected);
  }
  const now = new Date().toISOString();
  const created = emptyProduction({
    id: newId(),
    title: input.title.trim(),
    dateStart: input.dateStart,
    city: input.city.trim(),
    venueName: input.venueName.trim(),
    currency: input.currency,
    brand: input.brand,
    ...(input.partyId && input.partyId.trim() !== '' ? { partyId: input.partyId.trim() } : {}),
    now,
  });
  const save = async (): Promise<Production> => {
    const records = await readAll(root);
    if (created.partyId !== undefined && records.some((item) => item.partyId === created.partyId)) {
      throw new Error(rejected);
    }
    const [linked] = await linkedProductions([created], root);
    if (usingDatabase(root)) {
      await insertStoredProduction(linked);
    } else {
      writeJson(root ?? operationalDirectory(), [...records, linked]);
    }
    return linked;
  };
  return usingDatabase(root) ? queueDatabase(save) : queueJson(save);
}

export async function commitProductionCommand(
  caller: ProductionCaller,
  id: string,
  expectedVersion: number,
  command: unknown,
  root?: string,
): Promise<Production> {
  assertAdmin(caller);
  const parsed = readProductionCommand(command);
  const now = new Date().toISOString();
  const save = async (): Promise<Production> => {
    const current = await readOne(id, root);
    if (!current || current.version !== expectedVersion) {
      throw new Error(changed);
    }
    if (parsed.type === 'link-party') {
      const records = await readAll(root);
      if (records.some((item) => item.id !== id && item.partyId === parsed.partyId)) {
        throw new Error(rejected);
      }
    }
    if (parsed.type === 'set-social-default-designer' && parsed.designer && !(await loadActiveDesigner(parsed.designer, root))) {
      throw new Error(rejected);
    }
    const next = applyProductionCommand(current, parsed, now);
    await persistOne(root, current, next);
    return next;
  };
  return usingDatabase(root) ? queueDatabase(save) : queueJson(save);
}

const artistFileLimit = 5_000_000;

function artistFilePath(id: string, root?: string): string {
  return join(root ?? operationalDirectory(), 'artist-bookings', id);
}

async function deleteArtistFile(id: string, bucket: string | undefined, root?: string): Promise<void> {
  if (bucket) await (await loadObjectStore()).deleteArtistBookingObject(bucket, id);
  else unlinkSync(artistFilePath(id, root));
}

export async function saveArtistBooking(
  caller: ProductionCaller,
  productionId: string,
  version: number,
  input: unknown,
  root?: string,
): Promise<void> {
  assertAdmin(caller);
  if (!isRecord(input) || !isRecord(input.booking)) throw new Error(rejected);
  const bookingInput = input.booking;
  const bookingId = text(bookingInput.id);
  const removeId = text(input.removeId);
  const upload = isRecord(input.upload) ? input.upload : undefined;
  const bucket = root ? undefined : (await loadObjectStore()).assetsBucketName();
  const save = async (): Promise<void> => {
    const current = (await readAll(root)).find((item) => item.id === productionId);
    if (!current || current.version !== version) throw new Error(changed);
    const existing = current.artistBookings?.find((item) => item.id === bookingId);
    const files = existing?.files ?? [];
    const removed = files.find((file) => file.id === removeId);
    if (removeId && !removed) throw new Error(rejected);
    const nextFiles = files.filter((file) => file.id !== removeId);
    let uploaded: ArtistBookingFile | undefined;
    let bytes: Buffer | undefined;
    if (upload) {
      const base64 = text(upload.base64);
      if (base64.length > Math.ceil(artistFileLimit / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) throw new Error(rejected);
      bytes = Buffer.from(base64, 'base64');
      if (!bytes.length || bytes.length > artistFileLimit) throw new Error(rejected);
      const name = text(upload.name).replace(/[\u0000-\u001f\u007f/\\]/g, '_').slice(0, 180);
      const kind = upload.kind === 'contract' || upload.kind === 'rider' ? upload.kind : 'other';
      uploaded = { id: newId(), name, kind };
      nextFiles.push(uploaded);
    }
    const parsed = parseArtistBooking({ ...(removed && existing ? existing : bookingInput), files: nextFiles });
    if (!parsed.ok) throw new Error(rejected);
    const next = bump(current, {
      ...current,
      artistBookings: [...(current.artistBookings ?? []).filter((item) => item.id !== bookingId), parsed.value],
    }, new Date().toISOString());
    if (uploaded && bytes) {
      if (bucket) await (await loadObjectStore()).putArtistBookingObject(bucket, uploaded.id, bytes);
      else {
        const path = artistFilePath(uploaded.id, root);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, bytes, { flag: 'wx' });
      }
    }
    try {
      await persistOne(root, current, next);
    } catch (error) {
      if (uploaded) await deleteArtistFile(uploaded.id, bucket, root).catch(() => undefined);
      throw error;
    }
    if (removed) await deleteArtistFile(removed.id, bucket, root).catch(() => undefined);
  };
  await (usingDatabase(root) ? queueDatabase(save) : queueJson(save));
}

export async function readArtistBookingFile(caller: ProductionCaller, productionId: string, fileId: string, root?: string) {
  const production = await readProduction(caller, productionId, root);
  const file = production.artistBookings?.flatMap((booking) => booking.files).find((item) => item.id === fileId);
  if (!file) return undefined;
  const store = root ? undefined : await loadObjectStore();
  const bucket = store?.assetsBucketName();
  const bytes = bucket && store ? await store.readArtistBookingObject(bucket, file.id) : readFileSync(artistFilePath(file.id, root));
  return bytes ? { name: file.name, base64: Buffer.from(bytes).toString('base64') } : undefined;
}

export async function commitDuplicateProduction(caller: ProductionCaller, id: string, root?: string): Promise<Production> {
  assertAdmin(caller);
  const now = new Date().toISOString();
  const save = async (): Promise<Production> => {
    const current = (await readAll(root)).find((item) => item.id === id);
    if (!current) {
      throw new Error(rejected);
    }
    const copy = duplicateShow(current, newId(), now);
    if (usingDatabase(root)) {
      await insertStoredProduction(copy);
    } else {
      const records = readJson(root ?? operationalDirectory());
      writeJson(root ?? operationalDirectory(), [...records, copy]);
    }
    return copy;
  };
  return usingDatabase(root) ? queueDatabase(save) : queueJson(save);
}

export async function commitImportOverview(caller: ProductionCaller, root?: string): Promise<Production[]> {
  assertAdmin(caller);
  const now = new Date().toISOString();
  const save = async (): Promise<Production[]> => {
    const current = await readAll(root);
    const imported = sheetOverview.map((show) => {
      const next = productionFromOverview(show, now);
      const previous = current.find((item) => item.id === show.id);
      if (!previous) {
        return next;
      }
      const kept = parseProduction({
        ...next,
        version: previous.version,
        createdAt: previous.createdAt,
        ...(previous.partyId === undefined ? {} : { partyId: previous.partyId }),
      });
      return kept.ok ? kept.value : next;
    });
    const next = [...current.filter((item) => item.source !== 'sheet'), ...imported];
    await persistReplacement(root, next);
    return imported;
  };
  return usingDatabase(root) ? queueDatabase(save) : queueJson(save);
}

export async function commitImportWorkbook(caller: ProductionCaller, csv: string, root?: string): Promise<Production[]> {
  assertAdmin(caller);
  const now = new Date().toISOString();
  const imported = productionsFromWorkbook(csv, now);
  const save = async (): Promise<Production[]> => {
    const current = await readAll(root);
    const importedKept = imported.map((next) => {
      const previous = current.find((item) => item.id === next.id);
      if (!previous) {
        return next;
      }
      const kept = parseProduction({
        ...next,
        version: previous.version,
        createdAt: previous.createdAt,
        ...(previous.partyId === undefined ? {} : { partyId: previous.partyId }),
      });
      return kept.ok ? kept.value : next;
    });
    const kept = current.filter((item) => item.source !== 'sheet');
    await persistReplacement(root, [...kept, ...importedKept]);
    return importedKept;
  };
  return usingDatabase(root) ? queueDatabase(save) : queueJson(save);
}

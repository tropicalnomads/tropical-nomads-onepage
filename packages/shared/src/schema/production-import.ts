import {
  emptyProduction,
  parseMoneyToCents,
  parseProduction,
  seedWalletIds,
  settleShow,
  type CostCategory,
  type MoneyChannel,
  type MoneyLine,
  type Production,
  type ProductionMark,
  type ProductionStatus,
} from './production.ts';
import { preferredSheetTitle } from './show-title.ts';

export interface OverviewSplit {
  walletId: string;
  cents: number;
}

export interface OverviewSlot {
  startsAt: string;
  artistName: string;
  genre: string;
}

export interface OverviewStage {
  name: string;
  slots: readonly OverviewSlot[];
}

export interface OverviewShow {
  id: string;
  mark: ProductionMark;
  dateStart: string;
  title: string;
  city: string;
  venueName: string;
  lineup: string;
  ticketsSold?: number;
  attendance?: number;
  investCents: number | null;
  returnCents: number | null;
  splits: readonly OverviewSplit[];
  status: ProductionStatus;
  note: string;
  stages?: readonly OverviewStage[];
}

export interface SheetWorkbook {
  overview: OverviewShow[];
  details: Production[];
}

function lineId(showId: string, kind: string, walletId: string): string {
  return `${showId}-${kind}-${walletId}`;
}

function outflow(showId: string, walletId: string, cents: number): MoneyLine {
  return {
    id: lineId(showId, 'out', walletId),
    kind: 'outflow',
    walletId,
    category: 'operations',
    actualCents: cents,
    forecastCents: cents,
    description: 'Importado da planilha',
    at: '',
    hasInvoice: false,
    source: 'sheet',
  };
}

function inflow(showId: string, walletId: string, cents: number): MoneyLine {
  return {
    id: lineId(showId, 'in', walletId),
    kind: 'inflow',
    walletId,
    channel: 'cash',
    actualCents: cents,
    forecastCents: cents,
    description: 'Importado da planilha',
    at: '',
    hasInvoice: false,
    source: 'sheet',
  };
}

export function productionFromOverview(show: OverviewShow, now: string): Production {
  const targets = new Map<string, number>(seedWalletIds.map((id) => [id, 0]));
  for (const split of show.splits) {
    targets.set(split.walletId, (targets.get(split.walletId) ?? 0) + split.cents);
  }
  const lines: MoneyLine[] = [];
  if (show.investCents !== null && show.returnCents !== null) {
    const result = show.returnCents - show.investCents;
    const splitSum = [...targets.values()].reduce((sum, cents) => sum + cents, 0);
    const gap = result - splitSum;
    targets.set('psygroove', (targets.get('psygroove') ?? 0) + gap);
    const holding = new Map<string, number>([...targets.keys()].map((id) => [id, 0]));
    holding.set('psygroove', show.returnCents);
    for (const id of targets.keys()) {
      if (id === 'psygroove') {
        continue;
      }
      const pay = -(targets.get(id) ?? 0);
      if (pay < 0) {
        const need = -pay;
        holding.set(id, need);
        holding.set('psygroove', (holding.get('psygroove') ?? 0) - need);
      }
    }
    if ([...holding.values()].some((cents) => cents < 0)) {
      throw new Error('overview import could not balance');
    }
    for (const [id, have] of holding) {
      const pay = have - (targets.get(id) ?? 0);
      if (pay < 0) {
        throw new Error('overview import could not balance');
      }
      if (have > 0) {
        lines.push(inflow(show.id, id, have));
      }
      if (pay > 0) {
        lines.push(outflow(show.id, id, pay));
      }
    }
  } else {
    for (const [id, cents] of targets) {
      if (cents > 0) {
        lines.push(inflow(show.id, id, cents));
      }
      if (cents < 0) {
        lines.push(outflow(show.id, id, -cents));
      }
    }
  }
  const base = emptyProduction({
    id: show.id,
    title: show.title,
    dateStart: show.dateStart,
    city: show.city,
    venueName: show.venueName,
    currency: 'EUR',
    brand: show.title.toLowerCase().includes('tropical nomads') ? 'tropical-nomads' : 'tropical-groove',
    now,
  });
  const note = [show.lineup === '' ? '' : show.lineup, show.note].filter((part) => part !== '').join(' · ');
  const parsed = parseProduction({
    ...base,
    status: show.status,
    mark: show.mark,
    source: 'sheet',
    note,
    lines,
    ...(show.stages
      ? {
          stages: show.stages.map((stage, stageIndex) => ({
            id: `${show.id}-stage-${stageIndex + 1}`,
            name: stage.name,
            slots: stage.slots.map((slot, slotIndex) => ({
              id: `${show.id}-slot-${stageIndex + 1}-${slotIndex + 1}`,
              startsAt: slot.startsAt,
              artistName: slot.artistName,
              genre: slot.genre,
              country: '',
              logistics: false,
              kit: false,
              posted: false,
            })),
          })),
        }
      : {}),
    ...(show.investCents !== null && show.investCents >= 0 ? { budgetCents: show.investCents } : {}),
    ...(show.ticketsSold !== undefined || show.attendance !== undefined ? { ticketing: 'external' as const } : {}),
    ...(show.ticketsSold === undefined ? {} : { ticketsSold: show.ticketsSold }),
    ...(show.attendance === undefined ? {} : { attendance: show.attendance }),
  });
  if (!parsed.ok) {
    throw new Error(parsed.errors.join('; '));
  }
  const settled = settleShow(parsed.value);
  if (show.investCents !== null && show.returnCents !== null && settled.realResultCents !== show.returnCents - show.investCents) {
    throw new Error('overview import result drifted');
  }
  return parsed.value;
}

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

function categoryFrom(value: string): CostCategory | undefined {
  switch (fold(value)) {
    case 'ALIMENTACAO':
      return 'food';
    case 'ARTES':
      return 'art';
    case 'AUDIOVISUAL':
      return 'audiovisual';
    case 'DECORA':
      return 'decor';
    case 'LINEUP':
      return 'lineup';
    case 'MARKETING':
      return 'marketing';
    case 'OPERACAO':
      return 'operations';
    case 'TRANSPORTE':
      return 'transport';
    case 'VENUE':
      return 'venue';
    case 'ACOMODACAO':
      return 'accommodation';
    default:
      return undefined;
  }
}

function channelFrom(value: string): MoneyChannel | undefined {
  const folded = fold(value);
  if (folded === 'DINHEIRO') {
    return 'cash';
  }
  if (folded === 'EVENTBRITE' || folded === 'EVEBTBRITE') {
    return 'eventbrite';
  }
  if (folded === 'SUMUP') {
    return 'sumup';
  }
  if (folded === 'REVOLUT') {
    return 'revolut';
  }
  if (folded === 'LISTAS' || folded === 'LISTA') {
    return 'list';
  }
  return undefined;
}

function walletFrom(value: string): string | undefined {
  const folded = fold(value);
  if (folded === 'JULIO') {
    return 'julio';
  }
  if (folded === 'GUI') {
    return 'gui';
  }
  if (folded === 'SHIVA') {
    return 'shiva';
  }
  if (folded.startsWith('PSYGROOVE') || folded === 'CONTA PSY GROOVE') {
    return 'psygroove';
  }
  return undefined;
}

export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index] ?? '';
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }
    if (char === ',' && !quoted) {
      cells.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  cells.push(current);
  return cells;
}

function sheetDate(value: string): string | undefined {
  const match = /^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/.exec(value.trim());
  if (match) {
    const day = match[1] ?? '';
    const month = match[2] ?? '';
    let year = match[3] ?? '';
    if (year.length === 2) {
      year = `20${year}`;
    }
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  const serial = /^(\d{5})(?:\.0+)?$/.exec(value.trim());
  if (!serial) {
    return undefined;
  }
  const days = Number(serial[1]);
  if (days < 20000 || days > 80000) {
    return undefined;
  }
  const date = new Date(Date.UTC(1899, 11, 30) + days * 86400000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function moneyCell(value: string): number | undefined {
  const trimmed = value.trim().replace(/\s/g, '').replace(/[€£]/g, '');
  if (/^[−-]?\d{5}(?:\.0+)?$/.test(trimmed)) {
    return undefined;
  }
  const negative = trimmed.startsWith('-') || trimmed.startsWith('−');
  const body = trimmed.replace(/^[−-]/, '');
  if (/^\d+\.\d+$/.test(body)) {
    const cents = Math.round(Number(body) * 100);
    if (!Number.isSafeInteger(cents)) {
      return undefined;
    }
    return negative ? -cents : cents;
  }
  return parseMoneyToCents(value);
}

function placeName(value: string): string {
  const trimmed = value.trim();
  if (trimmed === '-' || trimmed === '—') {
    return '';
  }
  const folded = fold(trimmed);
  if (folded === 'LONDRES' || folded === 'LONDON') {
    return 'London';
  }
  if (folded.startsWith('TOEK')) {
    return 'Toekomst';
  }
  return trimmed;
}

function headerIndex(header: readonly string[], name: string): number {
  return header.findIndex((cell) => fold(cell) === fold(name));
}

function parseOverview(csv: string): OverviewShow[] {
  const rows = csv.split(/\r?\n/).map(splitCsvLine);
  const headerIndexRow = rows.findIndex((row) => row.some((cell) => fold(cell) === 'EVENTO'));
  if (headerIndexRow < 0) {
    return [];
  }
  const header = rows[headerIndexRow] ?? [];
  const evento = headerIndex(header, 'Evento');
  const data = headerIndex(header, 'Data');
  const trafego = headerIndex(header, 'Trafego');
  const bookada = headerIndex(header, 'Bookada');
  const lineup = header.findIndex((cell) => fold(cell).startsWith('LINEUP'));
  const paid = headerIndex(header, 'Paid');
  const total = headerIndex(header, 'Total');
  const invest = headerIndex(header, 'Invest');
  const returned = headerIndex(header, 'Return');
  const pg = header.findIndex((cell) => fold(cell).startsWith('PSY'));
  const julio = headerIndex(header, 'Júlio');
  const shiva = headerIndex(header, 'Shiva');
  const gui = headerIndex(header, 'Gui');
  const shows: OverviewShow[] = [];
  for (const row of rows.slice(headerIndexRow + 1)) {
    if (row.some((cell) => fold(cell).includes('BOOKINGS'))) {
      break;
    }
    const date = sheetDate(row[data] ?? '');
    const title = (row[evento] ?? '').trim();
    if (date === undefined || title === '') {
      continue;
    }
    const markCell = (row[trafego] ?? '').trim();
    const mark: ProductionMark = markCell === 'A' || markCell === 'C' || markCell === 'S' ? markCell : '';
    const city = placeName(row[evento + 1] ?? '');
    const pounds = city === 'London';
    const investCents = moneyCell(row[invest] ?? '');
    const returnCents = moneyCell(row[returned] ?? '');
    const splits = [
      { walletId: 'psygroove', cents: moneyCell(row[pg] ?? '') ?? 0 },
      { walletId: 'julio', cents: moneyCell(row[julio] ?? '') ?? 0 },
      { walletId: 'shiva', cents: moneyCell(row[shiva] ?? '') ?? 0 },
      { walletId: 'gui', cents: moneyCell(row[gui] ?? '') ?? 0 },
    ];
    const cancelled = fold(title).includes('CANCELADA');
    const lineupText = lineup < 0 ? '' : (row[lineup] ?? '').trim();
    const ticketsSold = paid < 0 ? undefined : headcountCell(row[paid] ?? '');
    const attendance = total < 0 ? undefined : headcountCell(row[total] ?? '');
    shows.push({
      id: `sheet-${date}-${fold(city === '' ? 'show' : city).toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'show'}`,
      mark,
      dateStart: date,
      title,
      city,
      venueName: placeName(row[evento + 2] ?? ''),
      lineup: lineupText === '-' ? '' : lineupText,
      ...(ticketsSold === undefined ? {} : { ticketsSold }),
      ...(attendance === undefined ? {} : { attendance }),
      investCents: pounds || investCents === undefined ? null : investCents,
      returnCents: pounds || returnCents === undefined ? null : returnCents,
      splits,
      status: cancelled ? 'cancelled' : 'done',
      note: pounds
        ? 'A caixa da aba está em libras (£3.105,00 de saída e £3.392,29 de entrada). O ano carrega −€540,72 no Júlio.'
        : fold(row[bookada] ?? '') === 'NAO'
          ? 'Não bookada'
          : '',
    });
  }
  return shows;
}

function detailIdentity(name: string): { city: string; dateStart: string } | undefined {
  if (/summer calling/i.test(name)) {
    return undefined;
  }
  const match = /^(\S+)\s+.*?(\d{2})[./](\d{2})[./](\d{4})\s*$/.exec(name.trim());
  if (!match) {
    return undefined;
  }
  const city = match[1] ?? '';
  const day = match[2] ?? '';
  const month = match[3] ?? '';
  const year = match[4] ?? '';
  return { city: placeName(city.slice(0, 1).toUpperCase() + city.slice(1).toLowerCase()), dateStart: `${year}-${month}-${day}` };
}

function costCategoryIndex(row: readonly string[]): number {
  for (let index = 0; index < row.length; index += 1) {
    if (categoryFrom(row[index] ?? '') === undefined) {
      continue;
    }
    if (categoryFrom(row[index + 1] ?? '') !== undefined) {
      continue;
    }
    const description = (row[index - 1] ?? '').trim();
    if (description === '' || moneyCell(description) !== undefined) {
      continue;
    }
    const folded = fold(description);
    if (folded === 'DESCRICAO' || folded === 'CATEGORIA' || folded === 'NOTES' || folded === 'NOTE') {
      continue;
    }
    return index;
  }
  return -1;
}

function detailLines(rows: readonly string[][], idPrefix: string): MoneyLine[] {
  const lines: MoneyLine[] = [];
  for (const row of rows) {
    const categoryIndex = costCategoryIndex(row);
    if (categoryIndex >= 5) {
      const category = categoryFrom(row[categoryIndex] ?? '');
      const description = (row[categoryIndex - 1] ?? '').trim();
      const foldedDescription = fold(description);
      const descriptionIsText =
        description !== '' && moneyCell(description) === undefined && foldedDescription !== 'DESCRICAO' && foldedDescription !== 'NOTES';
      const namedWallet = walletFrom(row[categoryIndex - 5] ?? '');
      const wallet = namedWallet ?? (descriptionIsText ? 'psygroove' : undefined);
      const forecast = moneyCell(row[categoryIndex - 3] ?? '');
      const actual = moneyCell(row[categoryIndex - 2] ?? '');
      const forecastOk = forecast !== undefined && forecast > 0;
      const actualOk = actual !== undefined && actual > 0;
      if (
        descriptionIsText &&
        category !== undefined &&
        wallet !== undefined &&
        (forecastOk || actualOk) &&
        (forecast === undefined || forecast >= 0) &&
        (actual === undefined || actual >= 0)
      ) {
        const invoice = fold(row[categoryIndex + 1] ?? '');
        lines.push({
          id: `${idPrefix}-line-${lines.length + 1}`,
          kind: 'outflow',
          walletId: wallet,
          category,
          description,
          at: sheetDate(row[categoryIndex - 4] ?? '') ?? (row[categoryIndex - 4] ?? '').trim(),
          hasInvoice: invoice === 'S' || invoice === 'SIM',
          source: 'sheet',
          ...(forecastOk && forecast !== undefined ? { forecastCents: forecast } : {}),
          ...(actualOk && actual !== undefined ? { actualCents: actual } : {}),
        });
        continue;
      }
    }
    const channelIndex = row.findIndex((cell) => channelFrom(cell) !== undefined);
    if (channelIndex < 0) {
      continue;
    }
    const channel = channelFrom(row[channelIndex] ?? '');
    const wallet =
      row
        .slice(0, channelIndex)
        .map((cell) => walletFrom(cell))
        .find((item) => item !== undefined) ?? 'psygroove';
    const after = row.slice(channelIndex + 1);
    const amount = after.map((cell) => moneyCell(cell)).find((item) => item !== undefined && item > 0);
    const description =
      after
        .map((cell) => cell.trim())
        .find((cell) => cell !== '' && moneyCell(cell) === undefined && !headerWord(cell) && categoryFrom(cell) === undefined && !/^\d+(\.0+)?$/.test(cell)) ?? '';
    if (channel === undefined || amount === undefined) {
      continue;
    }
    if (fold(description) === 'PAGAMENTO' || fold(description).startsWith('PAGAMENTO')) {
      if (wallet !== 'psygroove') {
        lines.push({
          id: `${idPrefix}-line-${lines.length + 1}`,
          kind: 'transfer',
          walletId: 'psygroove',
          counterWalletId: wallet,
          actualCents: amount,
          description,
          at: '',
          hasInvoice: false,
          source: 'sheet',
        });
      }
      continue;
    }
    lines.push({
      id: `${idPrefix}-line-${lines.length + 1}`,
      kind: 'inflow',
      walletId: wallet,
      channel,
      actualCents: amount,
      forecastCents: amount,
      description,
      at: '',
      hasInvoice: false,
      source: 'sheet',
    });
  }
  return lines;
}

function writtenClock(value: string): string | undefined {
  const match = /^(\d{1,2})[:h](\d{2})$/.exec(value.trim());
  if (!match) {
    return undefined;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    return undefined;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function excelClock(value: string): string | undefined {
  const trimmed = value.trim();
  if (!/^(?:0|1)(?:\.0+)?$/.test(trimmed) && !/^0\.\d+$/.test(trimmed)) {
    return undefined;
  }
  const fraction = Number(trimmed);
  if (!Number.isFinite(fraction) || fraction < 0 || fraction >= 1) {
    return undefined;
  }
  const minutes = Math.round(fraction * 24 * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function clockFrom(value: string): string | undefined {
  return writtenClock(value) ?? excelClock(value);
}

function looksLikeArtist(value: string): boolean {
  const trimmed = value.trim();
  return /[A-Za-zÀ-ÿ]/.test(trimmed) || /^(fim|end)$/i.test(trimmed);
}

function stripMarks(value: string): string {
  return value.replace(/[✅🆗]/gu, '').replace(/\s+/g, ' ').trim();
}

function isMarkCell(value: string): boolean {
  const trimmed = value.trim();
  return trimmed !== '' && /^[✅🆗]+$/u.test(trimmed);
}

function stageStop(row: readonly string[]): boolean {
  const first = row.map((cell) => cell.trim()).find((cell) => cell !== '') ?? '';
  if (clockFrom(first) !== undefined) {
    return false;
  }
  const foldedFirst = fold(first);
  return foldedFirst === 'CONSOLIDADO' || foldedFirst === 'STATUS' || foldedFirst === 'HORA' || foldedFirst === 'LOTE' || foldedFirst.startsWith('PROJE');
}

function headerWord(value: string): boolean {
  const folded = fold(value);
  return (
    folded === 'TIME' ||
    folded === 'HORA' ||
    folded === 'ARTIST' ||
    folded === 'ARTISTA' ||
    folded === 'LOG' ||
    folded === 'KIT' ||
    folded === 'POST' ||
    folded === 'PGMT' ||
    folded === 'DATA' ||
    folded === 'TIPO' ||
    folded === 'VALOR' ||
    folded === 'DESCRICAO' ||
    folded === 'NOTES' ||
    folded === 'NOTE' ||
    folded === 'SIM' ||
    folded === 'BUDGET' ||
    folded === 'STATUS' ||
    folded === 'NOME' ||
    folded === 'LOTE' ||
    folded === 'PAGAMENTOS' ||
    folded === 'CATEGORIA' ||
    folded === 'PREVISAO' ||
    folded === 'REAL' ||
    folded === 'INVOICE'
  );
}

function stageBlocks(rows: readonly string[][], idPrefix: string): Production['stages'] {
  const stages: Production['stages'] = [];
  let current: Production['stages'][number] | undefined;
  let pending = '';
  const openStage = (name: string) => {
    if (current && current.slots.length > 0) {
      stages.push(current);
    }
    current = { id: `${idPrefix}-stage-${stages.length + 1}`, name, slots: [] };
    pending = '';
  };
  for (const row of rows) {
    if (stageStop(row)) {
      if (current && current.slots.length > 0) {
        stages.push(current);
      }
      current = undefined;
      break;
    }
    const firstIndex = row.findIndex((cell) => cell.trim() !== '');
    const first = firstIndex < 0 ? '' : (row[firstIndex] ?? '').trim();
    const clock = clockFrom(first);
    const rawArtist = firstIndex < 0 ? '' : (row[firstIndex + 1] ?? '');
    const artist = stripMarks(rawArtist);
    if (clock !== undefined && artist !== '' && !headerWord(artist) && looksLikeArtist(rawArtist)) {
      if (/^(fim|end)$/i.test(artist)) {
        continue;
      }
      if (pending !== '' && (current === undefined || current.name !== pending)) {
        openStage(pending);
      }
      if (!current) {
        openStage('Stage');
      }
      const stage = current;
      if (!stage) {
        continue;
      }
      const markCells = row.slice(firstIndex + 2, firstIndex + 8).filter((cell) => isMarkCell(cell));
      const genre =
        row
          .slice(firstIndex + 2, firstIndex + 8)
          .map((cell) => stripMarks(cell))
          .find(
            (cell) =>
              cell !== '' &&
              clockFrom(cell) === undefined &&
              moneyCell(cell) === undefined &&
              !headerWord(cell) &&
              categoryFrom(cell) === undefined &&
              walletFrom(cell) === undefined &&
              channelFrom(cell) === undefined,
          ) ?? '';
      stage.slots.push({
        id: `${idPrefix}-slot-${stages.length + 1}-${stage.slots.length + 1}`,
        startsAt: clock,
        artistName: artist,
        genre,
        country: '',
        logistics: /[✅🆗]/u.test(rawArtist) || markCells.length >= 1,
        kit: markCells.length >= 2,
        posted: markCells.length >= 3,
      });
      continue;
    }
    const label = stripMarks(first);
    if (
      label !== '' &&
      label.length < 48 &&
      /[A-Za-zÀ-ÿ]/.test(label) &&
      !headerWord(label) &&
      walletFrom(label) === undefined &&
      categoryFrom(label) === undefined &&
      !fold(label).startsWith('TROPICAL')
    ) {
      pending = label;
    }
  }
  if (current && current.slots.length > 0) {
    stages.push(current);
  }
  return stages;
}

function taskStatus(value: string): Production['tasks'][number]['status'] {
  const folded = fold(value);
  if (folded === 'DONE' || folded === 'FEITO' || folded === 'OK' || folded === 'SIM') {
    return 'done';
  }
  if (folded === 'DOING' || folded === 'FAZENDO') {
    return 'doing';
  }
  if (folded.includes('PAY') || folded.includes('PAGAR')) {
    return 'to_pay';
  }
  return 'open';
}

function taskRows(rows: readonly string[][], idPrefix: string): Production['tasks'] {
  const headerAt = rows.findIndex((row) => row.some((cell) => fold(cell) === 'STATUS') && row.some((cell) => fold(cell) === 'NOME'));
  if (headerAt < 0) {
    return [];
  }
  const header = rows[headerAt] ?? [];
  const statusAt = header.findIndex((cell) => fold(cell) === 'STATUS');
  const nameAt = header.findIndex((cell) => fold(cell) === 'NOME');
  const titleAt = header.findIndex((cell) => fold(cell) === 'DESCRICAO');
  const notesAt = header.findIndex((cell) => fold(cell) === 'NOTES' || fold(cell) === 'NOTE');
  const tasks: Production['tasks'] = [];
  for (const row of rows.slice(headerAt + 1)) {
    const foldedRow = row.map((cell) => fold(cell));
    if (foldedRow.some((cell) => cell === 'HORA') && foldedRow.some((cell) => cell === 'ORIGEM')) {
      break;
    }
    const title = (row[titleAt] ?? '').trim();
    const foldedTitle = fold(title);
    if (title === '' || foldedTitle === 'DESCRICAO' || foldedTitle === 'DESTINO' || foldedTitle === 'ORIGEM' || foldedTitle === 'HORA' || clockFrom(title) !== undefined) {
      continue;
    }
    if (clockFrom(row[statusAt] ?? '') !== undefined || clockFrom(row[nameAt] ?? '') !== undefined) {
      continue;
    }
    const owner =
      (row[nameAt] ?? '')
        .split(/[/+,]/)
        .map((part) => walletFrom(part))
        .find((item) => item !== undefined) ?? 'psygroove';
    const notes = notesAt < 0 ? '' : (row[notesAt] ?? '').trim();
    tasks.push({
      id: `${idPrefix}-task-${tasks.length + 1}`,
      title,
      notes,
      ownerWalletId: owner,
      status: taskStatus(row[statusAt] ?? ''),
    });
  }
  return tasks;
}

function headcountCell(value: string): number | undefined {
  return wholeQuantity(value.trim().replace(/~$/, ''));
}

function wholeQuantity(value: string): number | undefined {
  const trimmed = value.trim();
  if (!/^\d+(?:\.0+)?$/.test(trimmed)) {
    return undefined;
  }
  const quantity = Number(trimmed);
  if (!Number.isInteger(quantity) || quantity < 0) {
    return undefined;
  }
  return quantity;
}

function ticketScenarios(rows: readonly string[][], idPrefix: string): Production['scenarios'] {
  const scenarios: Production['scenarios'] = [];
  let kind: Production['scenarios'][number]['kind'] = 'actual';
  let name = 'Real';
  let columns: { name: number; price: number; fee: number; qty: number } | undefined;
  let lots: Production['scenarios'][number]['lots'] = [];
  const flush = () => {
    if (lots.length === 0) {
      return;
    }
    scenarios.push({ id: `${idPrefix}-scenario-${scenarios.length + 1}`, name, kind, lots });
    lots = [];
  };
  for (const row of rows) {
    const projection = row.find((cell) => fold(cell).startsWith('PROJE'));
    if (projection) {
      flush();
      kind = 'projection';
      name = projection.trim();
      columns = undefined;
      continue;
    }
    if (row.some((cell) => fold(cell) === 'CONSOLIDADO')) {
      flush();
      kind = 'actual';
      name = 'Consolidado';
      columns = undefined;
      continue;
    }
    const lote = row.findIndex((cell) => fold(cell) === 'LOTE');
    const price = row.findIndex((cell) => fold(cell) === 'PRECO' || fold(cell).startsWith('PRECO'));
    const qty = row.findIndex((cell) => fold(cell) === 'QTD' || fold(cell) === 'QUANTIDADE');
    if (lote >= 0 && price >= 0 && qty >= 0) {
      flush();
      const fee = row.findIndex((cell) => fold(cell).includes('TAX'));
      columns = { name: lote, price, fee: fee >= 0 ? fee : price, qty };
      continue;
    }
    if (columns === undefined) {
      continue;
    }
    const lotName = (row[columns.name] ?? '').trim();
    const folded = fold(lotName);
    if (lotName === '' || folded === 'PAID' || folded === 'TOTAL' || folded === 'FREE' || folded === 'LOTE') {
      continue;
    }
    const quantity = wholeQuantity(row[columns.qty] ?? '');
    if (quantity === undefined) {
      continue;
    }
    const priceCents = moneyCell(row[columns.price] ?? '') ?? 0;
    const feeCents = moneyCell(row[columns.fee] ?? '');
    if (priceCents < 0 || (feeCents !== undefined && feeCents < 0)) {
      continue;
    }
    lots.push({
      id: `${idPrefix}-lot-${scenarios.length + 1}-${lots.length + 1}`,
      name: lotName,
      priceCents,
      priceWithFeeCents: feeCents ?? priceCents,
      quantity,
      free: priceCents === 0 || folded.includes('FREE') || folded.includes('CREW'),
    });
  }
  flush();
  return scenarios;
}

function stayStamp(value: string, year: string): string | undefined {
  const match = /(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\s*[-–]\s*(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) {
    return undefined;
  }
  const day = (match[1] ?? '').padStart(2, '0');
  const month = (match[2] ?? '').padStart(2, '0');
  let stampYear = match[3] ?? year;
  if (stampYear.length === 2) {
    stampYear = `20${stampYear}`;
  }
  const hour = (match[4] ?? '').padStart(2, '0');
  const minute = match[5] ?? '00';
  return `${stampYear}-${month}-${day}T${hour}:${minute}`;
}

function logisticsFrom(rows: readonly string[][], year: string, idPrefix: string): { travel: Production['travel']; runs: Production['runs'] } {
  const travel: Production['travel'] = [];
  const runs: Production['runs'] = [];
  let shuttle = false;
  for (const row of rows) {
    const folded = row.map((cell) => fold(cell));
    if (folded.some((cell) => cell === 'HORA') && folded.some((cell) => cell === 'ORIGEM')) {
      shuttle = true;
      continue;
    }
    if (shuttle) {
      const timeIndex = row.findIndex((cell) => clockFrom(cell) !== undefined || /^\d{1,2}:\d{2}/.test(cell.trim()));
      if (timeIndex < 0) {
        continue;
      }
      const origin = (row[timeIndex + 1] ?? '').trim();
      const destination = (row[timeIndex + 2] ?? '').trim();
      if (origin === '' || destination === '' || !/[A-Za-zÀ-ÿ]/.test(origin)) {
        continue;
      }
      runs.push({
        id: `${idPrefix}-run-${runs.length + 1}`,
        at: clockFrom(row[timeIndex] ?? '') ?? (row[timeIndex] ?? '').trim().split('+')[0]?.trim() ?? '',
        origin,
        destination,
      });
      continue;
    }
    const stamps: { index: number; stamp: string }[] = [];
    row.forEach((cell, index) => {
      const stamp = stayStamp(cell, year);
      if (stamp) {
        stamps.push({ index, stamp });
      }
    });
    const first = stamps[0];
    const second = stamps[1];
    if (!first || !second) {
      continue;
    }
    const person = row
      .slice(0, first.index)
      .map((cell) => cell.trim())
      .reverse()
      .find(
        (cell) =>
          /[A-Za-zÀ-ÿ]/.test(cell) &&
          walletFrom(cell) === undefined &&
          categoryFrom(cell) === undefined &&
          fold(cell) !== 'CHEGADA' &&
          fold(cell) !== 'SAIDA',
      );
    if (!person) {
      continue;
    }
    travel.push({
      id: `${idPrefix}-travel-${travel.length + 1}`,
      person,
      arrivesAt: first.stamp,
      departsAt: second.stamp,
      fromPlace: '',
      toPlace: '',
      stay: '',
    });
  }
  return { travel, runs };
}

function parseDetail(name: string, csv: string, now: string): Production | undefined {
  const identity = detailIdentity(name);
  if (!identity) {
    return undefined;
  }
  const rows = csv.split(/\r?\n/).map(splitCsvLine);
  const flat = rows.flat().map((cell) => cell.trim());
  const sawBudget = rows.some((row) => row.some((cell) => fold(cell) === 'BUDGET'));
  let budgetCents = 0;
  let ticketGoal = 0;
  for (const row of rows) {
    const budgetAt = row.findIndex((cell) => fold(cell) === 'BUDGET');
    if (budgetAt >= 0) {
      const amount = row.slice(budgetAt + 1).map((cell) => moneyCell(cell)).find((item) => item !== undefined && item >= 0);
      if (amount !== undefined) {
        budgetCents = amount;
      }
    }
    const goalAt = row.findIndex((cell) => fold(cell) === 'TICKET GOAL');
    if (goalAt >= 0) {
      const goalText = (row[goalAt + 1] ?? '').trim();
      const goal = /^-?\d+(?:\.0+)?$/.test(goalText) ? Number(goalText) : Number(goalText.replace(/[^\d]/g, ''));
      if (Number.isInteger(goal) && goal >= 0) {
        ticketGoal = goal;
      }
    }
  }
  const id = `sheet-${identity.dateStart}-${identity.city.toLowerCase()}`;
  const lines = detailLines(rows, id);
  const stages = stageBlocks(rows, id);
  const tasks = taskRows(rows, id);
  const scenarios = ticketScenarios(rows, id);
  const logistics = logisticsFrom(rows, identity.dateStart.slice(0, 4), id);
  if (lines.length === 0 && stages.length === 0 && !sawBudget) {
    return undefined;
  }
  const titleCell = flat.find((cell) => fold(cell).startsWith('TROPICAL'));
  const cancelled = flat.some((cell) => fold(cell).includes('CANCELADA'));
  const parsed = parseProduction({
    ...emptyProduction({
      id,
      title: titleCell && titleCell.trim() !== '' ? titleCell.trim() : name.trim(),
      dateStart: identity.dateStart,
      city: identity.city,
      venueName: '',
      currency: 'EUR',
      brand: fold(titleCell ?? '').includes('NOMADS') ? 'tropical-nomads' : 'tropical-groove',
      now,
    }),
    status: cancelled ? 'cancelled' : 'planning',
    source: 'sheet',
    budgetCents,
    ticketGoal,
    lines,
    tasks,
    ...(stages.length > 0 ? { stages } : {}),
    ...(scenarios.length > 0 ? { scenarios } : {}),
    ...(logistics.travel.length > 0 ? { travel: logistics.travel } : {}),
    ...(logistics.runs.length > 0 ? { runs: logistics.runs } : {}),
  });
  if (!parsed.ok) {
    return undefined;
  }
  return parsed.value;
}

function tabsOf(text: string): { name: string; csv: string }[] {
  const parts = text.split(/\n(?=## )/);
  return parts.flatMap((part) => {
    const match = /^##\s+(.+)\n?([\s\S]*)$/.exec(part.trimStart());
    if (!match) {
      return [];
    }
    return [{ name: (match[1] ?? '').trim(), csv: match[2] ?? '' }];
  });
}

export function parsePartyWorkbook(text: string, now: string): SheetWorkbook {
  const overviewTab = tabsOf(text).find((tab) => fold(tab.name) === 'PARTIES');
  const overview = overviewTab ? parseOverview(overviewTab.csv) : [];
  const details = tabsOf(text).flatMap((tab) => {
    if (fold(tab.name) === 'PARTIES' || fold(tab.name) === 'INSTAGRAM') {
      return [];
    }
    const detail = parseDetail(tab.name, tab.csv, now);
    if (detail === undefined || detail.id === 'sheet-2026-11-28-berlin' || detail.id === 'sheet-2026-05-16-dublin' || detail.id === 'sheet-2026-12-05-floripa') {
      return [];
    }
    return [detail];
  });
  return { overview, details };
}

export function productionsFromWorkbook(text: string, now: string): Production[] {
  const workbook = parsePartyWorkbook(text, now);
  const overview = workbook.overview.map((show) => productionFromOverview(show, now));
  return mergeSheetProductions(overview, workbook.details);
}

export function mergeSheetProductions(overview: readonly Production[], details: readonly Production[]): Production[] {
  const used = new Set<string>();
  const merged = overview.map((show) => {
    const detail = details.find(
      (item) =>
        item.dateStart.slice(0, 10) === show.dateStart.slice(0, 10) &&
        item.city.toLowerCase() === show.city.toLowerCase() &&
        item.lines.length > 0 &&
        !used.has(item.id),
    );
    if (!detail) {
      return show;
    }
    used.add(detail.id);
    const parsed = parseProduction({
      ...detail,
      id: show.id,
      version: 1,
      mark: show.mark,
      title: preferredSheetTitle(show.title, detail.title, show.city, show.brand),
      venueName: detail.venueName.trim() === '' ? show.venueName : detail.venueName,
      city: show.city,
      status: detail.status === 'cancelled' || show.status === 'cancelled' ? 'cancelled' : show.status,
      note: 'Linhas importadas da aba. O balanço digitado no topo da aba não entra.',
      ...(show.ticketsSold !== undefined || show.attendance !== undefined ? { ticketing: 'external' as const } : {}),
      ...(show.ticketsSold === undefined ? {} : { ticketsSold: show.ticketsSold }),
      ...(show.attendance === undefined ? {} : { attendance: show.attendance }),
      createdAt: show.createdAt,
      updatedAt: show.updatedAt,
      source: 'sheet',
    });
    if (!parsed.ok) {
      return show;
    }
    return parsed.value;
  });
  return [...merged, ...details.filter((item) => !used.has(item.id))];
}

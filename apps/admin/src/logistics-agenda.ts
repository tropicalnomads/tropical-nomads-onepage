import type { Production } from 'tropical-nomads-shared';

export type AgendaKind = 'arrival' | 'departure' | 'stay' | 'shuttle' | 'duty' | 'note';

export interface AgendaEntry {
  key: string;
  kind: AgendaKind;
  name: string;
  detail: string;
  time: string;
  bookingId?: string;
}

export function logisticsDay(value: string): string {
  const day = /^(\d{4}-\d{2}-\d{2})(?:$|[T ])/.exec(value.trim())?.[1];
  if (!day) return '';
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : '';
}

function agendaTime(value: string, day: string) {
  if (!day) return value;
  return /^[\d-]{10}[T ](\d{2}:\d{2})/.exec(value.trim())?.[1] ?? (value.trim() === day ? '' : value);
}

const kindOrder: Record<AgendaKind, number> = { arrival: 0, shuttle: 1, duty: 2, departure: 3, stay: 4, note: 5 };

export function buildLogisticsAgenda(production: Pick<Production, 'travel' | 'runs' | 'artistBookings' | 'logisticsItems'>, eventDate: string) {
  const eventDay = logisticsDay(eventDate);
  const byDay = new Map<string, AgendaEntry[]>();
  const stays: Array<{ start: string; end: string; entry: AgendaEntry }> = [];
  function add(day: string, entry: AgendaEntry) {
    const bucket = byDay.get(day);
    if (bucket) bucket.push(entry);
    else byDay.set(day, [entry]);
  }
  for (const record of [
    ...production.travel.map((leg) => ({
      ...leg, key: `travel:${leg.id}`, notes: '', link: {},
    })),
    ...(production.artistBookings ?? []).map((booking) => ({
      ...booking, key: `booking:${booking.id}`, person: booking.name || booking.id, notes: booking.logistics,
      fromPlace: '', toPlace: '', link: { bookingId: booking.id },
    })),
  ]) {
    const start = logisticsDay(record.arrivesAt);
    const end = logisticsDay(record.departsAt);
    const base = { name: record.person, ...record.link };
    if (record.arrivesAt || record.fromPlace) {
      add(start, { ...base, key: `${record.key}:arrival`, kind: 'arrival', detail: record.fromPlace, time: agendaTime(record.arrivesAt, start) });
    }
    if (record.departsAt || record.toPlace) {
      add(end, { ...base, key: `${record.key}:departure`, kind: 'departure', detail: record.toPlace, time: agendaTime(record.departsAt, end) });
    }
    if (record.stay) {
      const entry = { ...base, key: `${record.key}:stay`, kind: 'stay' as const, detail: record.stay, time: '' };
      if (start && end && start <= end) stays.push({ start, end, entry });
      else if (start && end) {
        add(start, entry);
        add(end, entry);
      } else add(start || end, entry);
    }
    if (record.notes) {
      add(start || end, { ...base, key: `${record.key}:note`, kind: 'note', detail: record.notes, time: '' });
    }
  }
  for (const item of production.logisticsItems ?? []) {
    const day = logisticsDay(item.when);
    add(day, {
      key: `duty:${item.id}`, kind: 'duty', name: item.artistName, detail: item.detail,
      time: agendaTime(item.when, day), ...(item.bookingId ? { bookingId: item.bookingId } : {}),
    });
  }
  for (const run of production.runs) {
    const day = logisticsDay(run.at);
    add(day, { key: `run:${run.id}`, kind: 'shuttle', name: `${run.origin} → ${run.destination}`, detail: '', time: agendaTime(run.at, day) });
  }
  const days = [...new Set([...byDay.keys(), eventDay].filter(Boolean))].sort();
  function onDay(day: string) {
    return [
      ...(byDay.get(day) ?? []),
      ...(day ? stays.filter(({ start, end }) => day >= start && day <= end).map(({ entry }) => entry) : []),
    ].sort((a, b) => (a.time || '\uffff').localeCompare(b.time || '\uffff') || kindOrder[a.kind] - kindOrder[b.kind]);
  }
  return { days, eventDay, onDay, unscheduled: onDay('') };
}

export function logisticsMonthDays(month: string) {
  const first = new Date(`${month}-01T00:00:00Z`);
  if (!Number.isFinite(first.getTime())) return { blanks: 0, days: [] };
  const blanks = (first.getUTCDay() + 6) % 7;
  const days: string[] = [];
  for (const cursor = new Date(first); cursor.getUTCMonth() === first.getUTCMonth(); cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    days.push(cursor.toISOString().slice(0, 10));
  }
  return { blanks, days };
}

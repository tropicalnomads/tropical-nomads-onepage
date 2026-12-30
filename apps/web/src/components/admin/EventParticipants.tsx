'use client';

import { useState, type KeyboardEvent } from 'react';
import type { ParticipantRow, ParticipantStatus, ParticipantStatusFilter } from '../../admin/event-participants';
import { filterParticipants, participantCounts, participantTicketTypes } from '../../admin/event-participants';
import { adminText } from '../../i18n/copy';
import { useLanguage } from '../../i18n/provider';
import { adminFieldClass } from './form';
import { Button } from '../ui/Button';
import { NativeSelect } from '../ui/NativeSelect';

const statusClass: Record<ParticipantStatus, string> = {
  checked: 'border-ozora-turquoise/30 bg-ozora-turquoise/10 text-ozora-turquoise',
  open: 'border-ozora-yellow/30 bg-ozora-yellow/10 text-ozora-yellow',
  unpaid: 'border-ozora-coral/30 bg-ozora-coral/10 text-ozora-coral',
};

function keepEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === 'Enter') {
    event.preventDefault();
  }
}

export function EventParticipants({
  rows,
  eventId,
  embedded = false,
}: {
  rows: readonly ParticipantRow[];
  eventId: string;
  embedded?: boolean;
}) {
  const { language } = useLanguage();
  const text = (key: Parameters<typeof adminText>[1]) => adminText(language, key);
  const [query, setQuery] = useState('');
  const [ticketType, setTicketType] = useState('');
  const [status, setStatus] = useState<ParticipantStatusFilter>('all');
  const counts = participantCounts(rows);
  const types = participantTicketTypes(rows);
  const visible = filterParticipants(rows, query, ticketType, status);
  const checkInHref = `/check-in?event=${encodeURIComponent(eventId)}`;
  const countLabel = `block text-[10px] font-bold uppercase tracking-[0.13em] text-ozora-cream/45 sm:text-xs sm:tracking-[0.16em] ${embedded ? '[overflow-wrap:anywhere] max-md:tracking-wide md:truncate' : 'truncate'}`;
  const filterControl = `${adminFieldClass} mt-2 ${embedded ? 'max-md:min-h-11 max-md:py-2' : ''}`;
  const rowCell = embedded
    ? 'max-md:grid max-md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] max-md:items-start max-md:gap-2 max-md:px-0 max-md:py-0 max-md:[overflow-wrap:anywhere]'
    : '';
  const rowLabel = 'text-xs font-normal text-ozora-cream/55 md:hidden';

  function statusLabel(value: ParticipantStatus): string {
    switch (value) {
      case 'checked':
        return text('participantChecked');
      case 'open':
        return text('participantOpen');
      case 'unpaid':
        return text('participantUnpaid');
      default: {
        const unexpected: never = value;
        return unexpected;
      }
    }
  }

  return (
    <div className={embedded ? 'min-w-0' : 'mt-8'} role={embedded ? undefined : 'tabpanel'}>
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-ozora-navy/55">
        <div className={`p-5 md:p-7 ${embedded ? 'max-md:p-3' : ''}`}>
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div className="grid flex-1 grid-cols-3 divide-x divide-white/10 overflow-hidden rounded-3xl border border-white/10 bg-ozora-ink/20">
              <p className={`relative min-w-0 px-3 py-4 sm:px-5 sm:py-5 ${embedded ? 'max-sm:p-2' : ''}`}>
                <span className="absolute inset-x-3 top-0 h-px bg-ozora-turquoise/70 sm:inset-x-5" />
                <span className={countLabel}>
                  {text('participantPeople')}
                </span>
                <span className={`mt-2 block font-display text-3xl font-bold tabular-nums tracking-[-0.04em] text-ozora-cream sm:text-4xl ${embedded ? 'max-sm:text-xl [overflow-wrap:anywhere]' : ''}`}>{counts.people}</span>
              </p>
              <p className={`relative min-w-0 px-3 py-4 sm:px-5 sm:py-5 ${embedded ? 'max-sm:p-2' : ''}`}>
                <span className="absolute inset-x-3 top-0 h-px bg-ozora-yellow/70 sm:inset-x-5" />
                <span className={countLabel}>
                  {text('participantCheckedCount')}
                </span>
                <span className={`mt-2 block font-display text-3xl font-bold tabular-nums tracking-[-0.04em] text-ozora-yellow sm:text-4xl ${embedded ? 'max-sm:text-xl [overflow-wrap:anywhere]' : ''}`}>{counts.checkedIn}</span>
              </p>
              <p className={`relative min-w-0 px-3 py-4 sm:px-5 sm:py-5 ${embedded ? 'max-sm:p-2' : ''}`}>
                <span className="absolute inset-x-3 top-0 h-px bg-ozora-coral/70 sm:inset-x-5" />
                <span className={countLabel}>
                  {text('participantWaitingCount')}
                </span>
                <span className={`mt-2 block font-display text-3xl font-bold tabular-nums tracking-[-0.04em] text-ozora-coral sm:text-4xl ${embedded ? 'max-sm:text-xl [overflow-wrap:anywhere]' : ''}`}>{counts.waiting}</span>
              </p>
            </div>
            <Button href={checkInHref} tone="ghost" size="sm" className={`shrink-0 self-start border border-white/10 ${embedded ? 'max-md:min-h-11 max-sm:w-full' : ''}`}>
              {text('openCheckIn')}
            </Button>
          </div>

          <div className={`mt-6 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.8fr)] ${embedded ? 'max-md:mt-4 max-md:pt-4' : ''}`}>
            <label className="block min-w-0 text-[11px] font-bold uppercase tracking-[0.14em] text-ozora-cream/55">
              {text('participantSearch')}
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={keepEnter}
                className={filterControl}
              />
            </label>
            <label className="block min-w-0 text-[11px] font-bold uppercase tracking-[0.14em] text-ozora-cream/55">
              {text('participantType')}
              <NativeSelect value={ticketType} onChange={(event) => setTicketType(event.target.value)} className={filterControl}>
                <option value="">{text('participantAllTypes')}</option>
                {types.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="block min-w-0 text-[11px] font-bold uppercase tracking-[0.14em] text-ozora-cream/55">
              {text('participantStatusFilter')}
              <NativeSelect
                value={status}
                onChange={(event) => setStatus(event.target.value === 'checked' || event.target.value === 'open' || event.target.value === 'unpaid' ? event.target.value : 'all')}
                className={filterControl}
              >
                <option value="all">{text('participantAllStatuses')}</option>
                <option value="checked">{text('participantChecked')}</option>
                <option value="open">{text('participantOpen')}</option>
                <option value="unpaid">{text('participantUnpaid')}</option>
              </NativeSelect>
            </label>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="border-t border-white/10 px-5 py-8 text-sm text-ozora-cream/55 md:px-7">{text('participantEmpty')}</p>
        ) : visible.length === 0 ? (
          <p className="border-t border-white/10 px-5 py-8 text-sm text-ozora-cream/55 md:px-7">{text('participantNoMatch')}</p>
        ) : (
          <div className="overflow-x-auto border-t border-white/10">
            <table role="table" className={`w-full text-left text-sm ${embedded ? 'max-md:block md:min-w-[48rem]' : 'min-w-[48rem]'}`}>
              <thead role="rowgroup" className={`bg-ozora-ink/40 ${embedded ? 'max-md:sr-only' : ''}`}>
                <tr role="row" className="text-xs font-bold uppercase tracking-[0.14em] text-ozora-cream/45">
                  <th role="columnheader" scope="col" className="whitespace-nowrap px-5 py-3.5 font-bold md:pl-7">{text('participantName')}</th>
                  <th role="columnheader" scope="col" className="whitespace-nowrap px-4 py-3.5 font-bold">{text('participantEmail')}</th>
                  <th role="columnheader" scope="col" className="whitespace-nowrap px-4 py-3.5 font-bold">{text('ticketColumn')}</th>
                  <th role="columnheader" scope="col" className="whitespace-nowrap px-4 py-3.5 font-bold">{text('participantStatusFilter')}</th>
                  <th role="columnheader" scope="col" className="whitespace-nowrap px-5 py-3.5 font-bold md:pr-7">{text('participantNote')}</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className={`divide-y divide-white/10 ${embedded ? 'max-md:block' : ''}`}>
                {visible.map((row) => (
                  <tr key={row.id} role="row" className={`transition-colors hover:bg-ozora-ink/20 ${embedded ? 'max-md:grid max-md:gap-1.5 max-md:p-3' : ''}`}>
                    <td role="cell" className={`px-5 py-4 font-bold text-ozora-cream md:pl-7 ${embedded ? `${rowCell} md:whitespace-nowrap` : 'whitespace-nowrap'}`}>
                      {embedded ? <span className={rowLabel} aria-hidden="true">{text('participantName')}</span> : null}{row.name.trim() === '' ? '—' : row.name}
                    </td>
                    <td role="cell" className={`px-4 py-4 text-ozora-cream/70 ${embedded ? `${rowCell} md:whitespace-nowrap` : 'whitespace-nowrap'}`}>
                      {embedded ? <span className={rowLabel} aria-hidden="true">{text('participantEmail')}</span> : null}{row.email.trim() === '' ? '—' : row.email}
                    </td>
                    <td role="cell" className={`px-4 py-4 font-semibold text-ozora-cream/80 ${embedded ? `${rowCell} md:whitespace-nowrap` : 'whitespace-nowrap'}`}>
                      {embedded ? <span className={rowLabel} aria-hidden="true">{text('ticketColumn')}</span> : null}{row.ticketType.trim() === '' ? '—' : row.ticketType}
                    </td>
                    <td role="cell" className={`px-4 py-4 ${embedded ? `${rowCell} md:whitespace-nowrap` : 'whitespace-nowrap'}`}>
                      {embedded ? <span className={rowLabel} aria-hidden="true">{text('participantStatusFilter')}</span> : null}
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${statusClass[row.status]} ${embedded ? 'max-md:min-w-0 max-md:justify-self-start' : ''}`}>
                        {statusLabel(row.status)}
                      </span>
                    </td>
                    <td role="cell" className={`px-5 py-4 text-ozora-cream/60 md:pr-7 ${embedded ? `${rowCell} md:min-w-52` : 'min-w-52'}`}>
                      {embedded ? <span className={rowLabel} aria-hidden="true">{text('participantNote')}</span> : null}{row.note.trim() === '' ? '—' : row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { locales, rosterFind } from 'tropical-nomads-shared';
import { checkedSubjects, createCameraScanGate, lookupPeople, subjectKey, type CheckInState } from '../src/check-in/flow.ts';
import { checkInText, shellCopy } from '../src/i18n/copy.ts';

describe('check-in page', () => {
  it('keeps the scanner off the buyer copy and off the one-pager', () => {
    const page = readFileSync(new URL('../../admin/app/check-in/page.tsx', import.meta.url), 'utf8');
    const actions = readFileSync(new URL('../src/check-in/actions.ts', import.meta.url), 'utf8');
    const onePager = readFileSync(new URL('../../one-pager/src/components/UpcomingEventsList.tsx', import.meta.url), 'utf8');
    assert.equal(page.includes('secret'), false);
    assert.equal(actions.includes('markPaymentConfirmed'), false);
    assert.equal(actions.includes('recordRefund'), false);
    assert.equal(actions.includes('commitScan'), true);
    assert.equal(onePager.includes('QrCamera'), false);
    assert.equal(onePager.includes('checkInTicketAction'), false);
    for (const language of locales) {
      assert.equal(checkInText(language, 'alreadyUsed').trim().length > 0, true);
      assert.equal(checkInText(language, 'deniedBody').includes('http'), false);
      assert.equal(Object.keys(shellCopy.en.checkIn).sort().join(), Object.keys(shellCopy[language].checkIn).sort().join());
    }
  });

  it('scans consecutive tickets, suppresses codes held in view, and allows a deliberate rescan', () => {
    const scan = createCameraScanGate();
    const passed: string[] = [];
    let busy = false;
    function decode(id: string, time: number) {
      return scan(id, time, () => {
        if (busy) return false;
        passed.push(id);
        busy = true;
        return true;
      });
    }

    assert.equal(decode('first', 0), true);
    assert.equal(decode('first', 250), false);
    assert.equal(decode('second', 500), false);
    busy = false;
    assert.equal(decode('second', 750), true);
    busy = false;
    assert.equal(decode('first', 1_000), false);
    assert.equal(decode('second', 1_250), false);
    assert.equal(decode('first', 2_500), true);
    assert.deepEqual(passed, ['first', 'second', 'first']);
  });

  it('finds accents, out-of-order names, and QR ticket IDs without hiding refused states', () => {
    function person(id: string, name: string, state: CheckInState, listId?: string, email?: string) {
      return { id, name, state, listId, find: rosterFind([id, name, listId, email]) };
    }
    const people = [
      person('checked', 'Ána Reis', 'checked'),
      person('ticket-one', 'Ana Reis', 'open', undefined, 'ana@example.test'),
      person('unpaid', 'Ana Reis', 'unpaid'),
      person('guest', 'João Mendes', 'open', 'door-list'),
      person('other-list', 'João Mendes', 'open', 'different-list'),
    ];
    assert.deepEqual(lookupPeople(people, 'Reis Ana').map((row) => row.id), ['ticket-one', 'checked', 'unpaid']);
    assert.deepEqual(lookupPeople(people, 'jOa', 'door-list').map((row) => row.id), ['guest']);
    assert.deepEqual(lookupPeople(people, 'ana@example.test').map((row) => row.id), ['ticket-one']);
    assert.deepEqual(lookupPeople(people, JSON.stringify({ id: 'ticket-one', secret: 'unused' })).map((row) => row.id), ['ticket-one']);
  });

  it('counts server-confirmed admissions immediately and never twice after refreshing', () => {
    const scanned = subjectKey({ kind: 'ticket', id: 'same-id' });
    const guest = subjectKey({ kind: 'guest', id: 'same-id' });
    const newlyIssued = subjectKey({ kind: 'ticket', id: 'not-in-roster-yet' });
    const confirmed = new Set([scanned, newlyIssued]);
    assert.deepEqual(checkedSubjects([{ key: scanned, state: 'open' }, { key: guest, state: 'checked' }], confirmed),
      new Set([scanned, guest, newlyIssued]));
    assert.equal(checkedSubjects([
      { key: scanned, state: 'checked' },
      { key: guest, state: 'checked' },
      { key: newlyIssued, state: 'checked' },
    ], confirmed).size, 3);
  });
});

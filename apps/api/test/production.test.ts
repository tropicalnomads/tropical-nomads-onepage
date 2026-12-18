import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { productionFromOverview, settleShow } from 'tropical-nomads-shared';
import { applyProductionCommand, commitCreateProduction, commitDuplicateProduction, commitImportOverview, commitProductionCommand, listProductions, readArtistBookingFile, readProduction, saveArtistBooking } from '../src/production.ts';

import { sheetOverview } from '../src/sheet-overview.ts';

const now = '2026-12-17T12:00:00.000Z';
const admin = { role: 'admin' as const, actorId: 'admin-1' };
const door = { role: 'door' as const, actorId: 'door-1' };

function root(): string {
  return mkdtempSync(join(tmpdir(), 'tn-production-'));
}

describe('production store', () => {
  it('keeps event artist bookings and their private files scoped and versioned', async () => {
    const directory = root();
    const input = { title: 'Party', dateStart: '2027-03-12', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove' } as const;
    const event = await commitCreateProduction(admin, input, directory);
    const otherEvent = await commitCreateProduction(admin, input, directory);
    const booking = {
      id: 'artist:example', name: 'Example DJ', phone: '+353 123 4567', email: 'artist@example.test',
      contract: 'needed', feeCents: 50000, paidCents: 25000,
      rider: 'Two CDJs', logistics: 'Airport pickup', stay: 'Hotel', arrivesAt: '2027-03-12T19:00', departsAt: '2027-03-13T10:00',
    };
    const base64 = Buffer.from('Technical rider').toString('base64');
    const change = { booking, upload: { name: 'Technical rider.txt', kind: 'rider', base64 } };
    await assert.rejects(() => saveArtistBooking(door, event.id, event.version, change, directory), /not allowed/);
    await saveArtistBooking(admin, event.id, event.version, change, directory);
    await assert.rejects(() => saveArtistBooking(admin, event.id, event.version, change, directory), /changed/);
    const saved = await readProduction(admin, event.id, directory);
    const detail = saved.artistBookings?.[0];
    assert.ok(detail);
    const [file] = detail.files;
    assert.ok(file);
    assert.deepEqual(detail, { ...booking, files: [file] });
    assert.deepEqual(await readArtistBookingFile(admin, event.id, file.id, directory), { name: 'Technical rider.txt', base64 });
    assert.equal(await readArtistBookingFile(admin, otherEvent.id, file.id, directory), undefined);
    await assert.rejects(() => readArtistBookingFile(door, event.id, file.id, directory), /not allowed/);
    await saveArtistBooking(admin, event.id, saved.version, { booking: { id: booking.id }, removeId: file.id }, directory);
    assert.equal(await readArtistBookingFile(admin, event.id, file.id, directory), undefined);
    assert.deepEqual((await readProduction(admin, event.id, directory)).artistBookings, [{ ...booking, files: [] }]);
  });

  it('denies door and keeps a stale phone from overwriting the latest cost', async () => {
    const directory = root();
    await assert.rejects(() => listProductions(door, directory), /not allowed/);
    const created = await commitCreateProduction(
      admin,
      { title: 'Tropical Groove', dateStart: '2027-03-12', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove' },
      directory,
    );
    assert.equal(created.version, 1);
    const first = await commitProductionCommand(
      admin,
      created.id,
      1,
      {
        type: 'add-line',
        line: {
          kind: 'outflow',
          walletId: 'gui',
          category: 'food',
          description: 'Bebidas',
          at: '2027-03-12',
          hasInvoice: false,
          actualCents: 1778,
          forecastCents: 1778,
        },
      },
      directory,
    );
    assert.equal(first.version, 2);
    assert.equal(first.lines[0]?.actualCents, 1778);
    await assert.rejects(
      () =>
        commitProductionCommand(
          admin,
          created.id,
          1,
          {
            type: 'add-line',
            line: {
              kind: 'outflow',
              walletId: 'julio',
              category: 'art',
              description: 'Arte',
              at: '',
              hasInvoice: false,
              actualCents: 10000,
            },
          },
          directory,
        ),
      /changed/,
    );
    const stored = JSON.parse(readFileSync(join(directory, 'productions.json'), 'utf8')) as { records: { version: number; lines: unknown[] }[] };
    assert.equal(stored.records[0]?.version, 2);
    assert.equal(stored.records[0]?.lines.length, 1);
    const task = await commitProductionCommand(
      admin,
      created.id,
      2,
      { type: 'add-task', title: 'Pagar venue', notes: '', ownerWalletId: 'gui', status: 'to_pay', dueOn: '2027-03-01' },
      directory,
    );
    const taskId = task.tasks[0]?.id ?? '';
    const launched = await commitProductionCommand(
      admin,
      created.id,
      task.version,
      { type: 'launch-task', taskId, category: 'venue', actualCents: 39975, forecastCents: 39975 },
      directory,
    );
    assert.equal(launched.tasks[0]?.status, 'done');
    assert.equal(launched.lines.some((line) => line.taskId === taskId && line.actualCents === 39975), true);
    const settled = settleShow(launched);
    assert.equal(settled.wallets.find((wallet) => wallet.walletId === 'gui')?.balanceCents, -(1778 + 39975));
  });

  it('imports the sheet overview and lets a duplicate drop last month’s costs', async () => {
    const directory = root();
    const imported = await commitImportOverview(admin, directory);
    const dublin = imported.find((item) => item.id === 'sheet-2026-11-20-dublin');
    assert.ok(dublin);
    assert.equal(dublin.source, 'sheet');
    assert.equal(settleShow(dublin).wallets.find((wallet) => wallet.walletId === 'gui')?.balanceCents, -23222);
    const again = await commitImportOverview(admin, directory);
    assert.equal(again.length, sheetOverview.length);
    const listed = await listProductions(admin, directory);
    assert.equal(listed.filter((item) => item.source === 'sheet').length, sheetOverview.length);
    const halloween = imported.find((item) => item.id === 'sheet-2026-10-24-dublin');
    assert.equal(halloween?.stages[0]?.name, 'Terrace');
    assert.equal(halloween?.stages[0]?.slots[0]?.artistName, 'Octo (BR)');
    assert.equal(halloween?.stages[0]?.slots[1]?.artistName, 'Psyloverse (BR)');
    const terrace = halloween!.stages[0]!;
    const octo = terrace.slots[0]!;
    const reschedule = {
      type: 'save-slot' as const, stageId: terrace.id, slotId: octo.id, startsAt: '19:15',
      artistName: octo.artistName, artistId: '', country: octo.country,
      logistics: octo.logistics, kit: octo.kit, posted: octo.posted,
    };
    const unchangedAct = applyProductionCommand(halloween!, reschedule, now);
    assert.ok(octo.genre);
    assert.equal(unchangedAct.stages[0]?.slots[0]?.genre, octo.genre);
    const replacedAct = applyProductionCommand(halloween!, { ...reschedule, artistName: 'New guest' }, now);
    assert.equal(replacedAct.stages[0]?.slots[0]?.genre, '');
    const clearedGenre = applyProductionCommand(halloween!, { ...reschedule, genre: '' }, now);
    assert.equal(clearedGenre.stages[0]?.slots[0]?.genre, '');
    const linked = applyProductionCommand(
      halloween!,
      {
        type: 'save-slot', stageId: terrace.id, slotId: octo.id,
        startsAt: octo.startsAt, artistName: octo.artistName, artistId: 'octo', genre: octo.genre,
        country: octo.country, logistics: octo.logistics, kit: octo.kit, posted: octo.posted,
      },
      now,
    );
    const moved = applyProductionCommand(
      linked,
      { type: 'move-slot', stageId: terrace.id, slotId: terrace.slots[1]!.id, direction: 'up' },
      now,
    );
    assert.equal(moved.stages[0]?.slots[0]?.artistName, 'Psyloverse (BR)');
    assert.equal(moved.stages[0]?.slots[0]?.startsAt, '19:00');
    assert.equal(moved.stages[0]?.slots[1]?.artistName, 'Octo (BR)');
    assert.equal(moved.stages[0]?.slots[1]?.startsAt, '20:00');
    assert.equal(moved.stages[0]?.slots[0]?.id, octo.id);
    assert.equal(moved.stages[0]?.slots[0]?.artistId, undefined);
    assert.equal(moved.stages[0]?.slots[1]?.artistId, 'octo');
    const b2b = applyProductionCommand(moved, {
      type: 'add-slot', stageId: terrace.id, startsAt: '01:00', artistName: "Shivaion b2b Blazin'G",
      artistId: 'shivaion', artistIds: ['shivaion', 'blazing'], country: 'BR', genre: 'Forest',
    }, now);
    assert.deepEqual(b2b.stages[0]?.slots.at(-1)?.artistIds, ['shivaion', 'blazing']);
    const reordered = applyProductionCommand(
      halloween!,
      { type: 'reorder-slot', stageId: terrace.id, slotId: terrace.slots[2]!.id, toIndex: 0 },
      now,
    );
    assert.equal(reordered.stages[0]?.slots[0]?.id, terrace.slots[0]?.id);
    assert.equal(reordered.stages[0]?.slots[0]?.startsAt, '19:00');
    assert.equal(reordered.stages[0]?.slots[0]?.artistName, terrace.slots[2]?.artistName);
    assert.equal(reordered.stages[0]?.slots[1]?.artistName, terrace.slots[0]?.artistName);
    assert.equal(reordered.stages[0]?.slots[2]?.startsAt, terrace.slots[2]?.startsAt);
    assert.equal(reordered.stages[0]?.slots[2]?.artistName, terrace.slots[1]?.artistName);
    assert.throws(() => applyProductionCommand(halloween!, { type: 'reorder-slot', stageId: terrace.id, slotId: terrace.slots[0]!.id, toIndex: 99 }, now));
    const ended = applyProductionCommand(b2b, { type: 'set-stage-end', stageId: terrace.id, endsAt: '03:30' }, now);
    assert.equal(ended.stages[0]?.endsAt, '03:30');
    assert.equal(ended.stages[1]?.endsAt, undefined);
    assert.throws(() => applyProductionCommand(ended, { type: 'set-stage-end', stageId: terrace.id, endsAt: '25:99' }, now));
    const cleared = applyProductionCommand(ended, { type: 'set-stage-end', stageId: terrace.id, endsAt: '' }, now);
    assert.equal(cleared.stages[0]?.endsAt, undefined);
    const copy = await commitDuplicateProduction(admin, dublin.id, directory);
    assert.equal(copy.lines.length, 0);
    assert.equal(copy.budgetCents, dublin.budgetCents);
    assert.equal(copy.source, 'app');
    assert.notEqual(copy.id, dublin.id);
    for (const show of sheetOverview) {
      const production = productionFromOverview(show, now);
      if (show.investCents !== null && show.returnCents !== null) {
        assert.equal(settleShow(production).realResultCents, show.returnCents - show.investCents, show.id);
      }
      const gui = show.splits.find((split) => split.walletId === 'gui')?.cents ?? 0;
      assert.equal(settleShow(production).wallets.find((wallet) => wallet.walletId === 'gui')?.balanceCents, gui, show.id);
      assert.equal(production.ticketsSold, show.ticketsSold, show.id);
      assert.equal(production.attendance, show.attendance, show.id);
      assert.equal(production.ticketing, show.ticketsSold === undefined && show.attendance === undefined ? undefined : 'external', show.id);
    }
  });

  it('updates legacy tasks and preserves a launched expense until it is removed', async () => {
    const directory = root();
    const event = await commitCreateProduction(admin, {
      title: 'Task fixture', dateStart: '2027-03-12', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove',
    }, directory);
    const task = { title: 'Venue', notes: 'Deposit', ownerWalletId: 'gui', status: 'open', dueOn: '' } as const;
    const created = await commitProductionCommand(admin, event.id, event.version, { type: 'add-task', ...task }, directory);
    const taskId = created.tasks[0]!.id;
    assert.equal(created.tasks[0]?.dueOn, undefined);
    const edited = await commitProductionCommand(admin, event.id, created.version, {
      type: 'set-task', taskId, ...task, ownerWalletId: 'julio', status: 'to_pay', dueOn: '2027-03-10',
    }, directory);
    assert.deepEqual(edited.tasks[0], { id: taskId, ...task, ownerWalletId: 'julio', status: 'to_pay', dueOn: '2027-03-10' });
    const launch = { type: 'launch-task', taskId, category: 'venue', actualCents: 5000 } as const;
    const launched = await commitProductionCommand(admin, event.id, edited.version, launch, directory);
    const lineId = launched.tasks[0]!.lineId!;
    assert.equal(launched.lines.find((line) => line.id === lineId)?.walletId, 'julio');
    const updated = await commitProductionCommand(admin, event.id, launched.version, {
      type: 'set-task', taskId, ...task, title: 'Venue updated', status: 'to_pay',
    }, directory);
    assert.equal(updated.tasks[0]?.lineId, lineId);
    assert.equal(updated.tasks[0]?.dueOn, undefined);
    assert.deepEqual(updated.lines, launched.lines);
    await assert.rejects(() => commitProductionCommand(admin, event.id, updated.version, launch, directory), /production was not saved/);
    const removed = await commitProductionCommand(admin, event.id, updated.version, { type: 'remove-line', lineId }, directory);
    assert.equal(removed.tasks[0]?.lineId, undefined);
    assert.equal(removed.tasks[0]?.status, 'to_pay');
  });

  it('links an artist arrangement to a task for the person responsible', async () => {
    const directory = root();
    const event = await commitCreateProduction(admin, {
      title: 'Logistics', dateStart: '2027-03-13', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove',
    }, directory);
    const created = await commitProductionCommand(admin, event.id, event.version, {
      type: 'add-logistics', artistName: 'Anestetic', bookingId: '', kind: 'pickup', detail: 'Airport', when: '2027-03-12T18:00', ownerWalletId: 'gui',
    }, directory);
    const item = created.logisticsItems?.[0];
    const task = created.tasks.find((entry) => entry.id === item?.taskId);
    assert.equal(item?.artistName, 'Anestetic');
    assert.equal(task?.title, 'Pickup · Anestetic');
    assert.equal(task?.ownerWalletId, 'gui');
    assert.equal(task?.dueOn, '2027-03-12');
    const edited = await commitProductionCommand(admin, event.id, created.version, {
      type: 'set-logistics', logisticsId: item!.id, artistName: 'Anestetic', bookingId: '', kind: 'stay', detail: 'Hotel', when: '', ownerWalletId: 'julio',
    }, directory);
    assert.equal(edited.logisticsItems?.[0]?.kind, 'stay');
    assert.equal(edited.tasks.find((entry) => entry.id === item?.taskId)?.ownerWalletId, 'julio');
    assert.equal(edited.tasks.find((entry) => entry.id === item?.taskId)?.dueOn, undefined);
    const removed = await commitProductionCommand(admin, event.id, edited.version, { type: 'remove-logistics', logisticsId: item!.id }, directory);
    assert.equal(removed.logisticsItems?.length ?? 0, 0);
    assert.equal(removed.tasks.some((entry) => entry.id === item?.taskId), false);
  });

  it('changes an expense amount in place and keeps its linked task', async () => {
    const directory = root();
    const event = await commitCreateProduction(admin, {
      title: 'Costs', dateStart: '2027-03-13', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove',
    }, directory);
    const created = await commitProductionCommand(admin, event.id, event.version, {
      type: 'add-line',
      line: { kind: 'outflow', walletId: 'gui', category: 'venue', description: 'Deposit', at: '', hasInvoice: false, source: 'app', forecastCents: 39975 },
    }, directory);
    const lineId = created.lines[0]!.id;
    const tasked = await commitProductionCommand(admin, event.id, created.version, {
      type: 'add-task', title: 'Pay deposit', notes: '', ownerWalletId: 'gui', status: 'to_pay', dueOn: '',
    }, directory);
    const updated = await commitProductionCommand(admin, event.id, tasked.version, {
      type: 'set-expense-amount', lineId, field: 'actual', cents: 40000,
    }, directory);
    assert.equal(updated.lines[0]?.id, lineId);
    assert.equal(updated.lines[0]?.forecastCents, 39975);
    assert.equal(updated.lines[0]?.actualCents, 40000);
    assert.deepEqual(updated.tasks, tasked.tasks);
    const cleared = await commitProductionCommand(admin, event.id, updated.version, {
      type: 'set-expense-amount', lineId, field: 'forecast', cents: null,
    }, directory);
    assert.equal(cleared.lines[0]?.forecastCents, undefined);
    assert.equal(cleared.lines[0]?.actualCents, 40000);
    await assert.rejects(() => commitProductionCommand(admin, event.id, cleared.version, {
      type: 'set-expense-amount', lineId, field: 'actual', cents: null,
    }, directory), /production was not saved/);
    const renamed = await commitProductionCommand(admin, event.id, cleared.version, {
      type: 'set-expense-detail', lineId, field: 'description', value: 'Venue deposit',
    }, directory);
    assert.equal(renamed.lines[0]?.id, lineId);
    assert.equal(renamed.lines[0]?.description, 'Venue deposit');
    assert.equal(renamed.lines[0]?.actualCents, 40000);
    assert.deepEqual(renamed.tasks, cleared.tasks);
    const dated = await commitProductionCommand(admin, event.id, renamed.version, {
      type: 'set-expense-detail', lineId, field: 'at', value: '',
    }, directory);
    assert.equal(dated.lines[0]?.at, '');
    await assert.rejects(() => commitProductionCommand(admin, event.id, dated.version, {
      type: 'set-expense-detail', lineId, field: 'description', value: '   ',
    }, directory), /production was not saved/);
  });
});

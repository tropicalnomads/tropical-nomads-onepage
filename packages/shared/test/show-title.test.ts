import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeSheetTitle, planShowLinks, preferredSheetTitle, type NamedParty, type NamedShow } from '../src/schema/show-title.ts';

const groove = { id: 'groove', title: 'Tropical Groove: Burn in Noise', dateStart: '2026-06-05T19:00:00+02:00', city: 'Dublin', external: false };
const floripa = { id: 'forest', title: 'Forest Shankara #3 — Sacred Pulse', dateStart: '2026-12-05T20:00:00-03:00', city: 'Florianópolis', external: false };
const parties: NamedParty[] = [groove, floripa];

function show(input: Partial<NamedShow> & Pick<NamedShow, 'id' | 'title' | 'dateStart'>): NamedShow {
  return {
    city: 'Dublin',
    brand: 'tropical-groove',
    ...input,
  };
}

describe('sheet titles', () => {
  it('turns an all-caps tab name into the brand and subtitle', () => {
    assert.equal(normalizeSheetTitle('TROPICAL GROOVE - BURN IN NOISE TOUR', 'Dublin', 'tropical-groove'), 'Tropical Groove: Burn in Noise Tour');
    assert.equal(
      normalizeSheetTitle('TROPICAL NOMADS AMSTERDAM - BURN IN NOISE TOUR', 'Amsterdam', 'tropical-nomads'),
      'Tropical Nomads: Burn in Noise Tour',
    );
    assert.equal(normalizeSheetTitle('TROPICAL GROOVE', 'Dublin', 'tropical-groove'), 'Tropical Groove');
    assert.equal(normalizeSheetTitle('DUBLIN 16.05.2026', 'Dublin', 'tropical-groove'), 'Tropical Groove: Dublin');
    assert.equal(normalizeSheetTitle('Tropical Groove - Pre-Halloween', 'Dublin', 'tropical-groove'), 'Tropical Groove: Pre-Halloween');
    assert.equal(normalizeSheetTitle('Bom Shanka Label Night', 'London', 'tropical-groove'), 'Bom Shanka Label Night');
    assert.equal(normalizeSheetTitle('Tropical Nomads Showcase Athens', 'Athens', 'tropical-nomads'), 'Tropical Nomads Showcase Athens');
  });

  it('keeps a descriptive overview name when the tab only repeats the brand', () => {
    assert.equal(
      preferredSheetTitle('Tropical Groove - Burn in Noise', 'TROPICAL GROOVE', 'Dublin', 'tropical-groove'),
      'Tropical Groove: Burn in Noise',
    );
    assert.equal(
      preferredSheetTitle('Tropical Groove', 'TROPICAL GROOVE - BURN IN NOISE TOUR', 'Dublin', 'tropical-groove'),
      'Tropical Groove: Burn in Noise Tour',
    );
  });

  it('connects a spreadsheet show to the website party on the same date and hides the duplicate', () => {
    const connected = planShowLinks([show({ id: 'sheet-burn', title: 'TROPICAL GROOVE - BURN IN NOISE TOUR', dateStart: '2026-06-05' })], parties);
    assert.equal(connected[0]?.title, groove.title);
    assert.equal(connected[0]?.partyId, groove.id);
    assert.equal(connected[0]?.listed, false);

    const plans = planShowLinks(
      [
        show({ id: 'sheet-floripa', title: 'Forest Shankara', dateStart: '2026-12-05', city: 'Floripa' }),
        show({ id: 'app-floripa', title: floripa.title, dateStart: '2026-12-05', city: 'Florianópolis', partyId: floripa.id, brand: 'other' }),
        show({ id: 'sheet-may', title: 'DUBLIN 16.05.2026', dateStart: '2026-05-16' }),
        show({ id: 'linked-caps', title: 'TROPICAL GROOVE', dateStart: '2026-06-05', partyId: groove.id }),
      ],
      parties,
    );
    const sheetFloripa = plans.find((plan) => plan.id === 'sheet-floripa');
    const may = plans.find((plan) => plan.id === 'sheet-may');
    const linked = plans.find((plan) => plan.id === 'linked-caps');
    assert.equal(sheetFloripa?.listed, false);
    assert.equal(sheetFloripa?.partyId, undefined);
    assert.equal(may?.title, 'Tropical Groove: Dublin');
    assert.equal(may?.listed, true);
    assert.equal(linked?.title, groove.title);
    assert.equal(linked?.listed, false);
    const promoted = planShowLinks(
      [show({ id: 'friend', title: "New Year's ReVolution 2", dateStart: '2027-01-15', city: 'Utrecht', partyId: '118779' })],
      [{ id: '118779', title: "New Year's ReVolution 2", dateStart: '2027-01-15T23:00:00+01:00', city: 'Utrecht', external: true }],
    );
    assert.equal(promoted[0]?.listed, false);
  });
});

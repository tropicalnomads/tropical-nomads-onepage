import assert from 'node:assert/strict';
import { it } from 'node:test';
import { toursByYear } from '../src/tours-timeline.ts';

it('splits a cross-year tour into a clipped bar for each year', () => {
  const row = { tour: { startsOn: '2026-12-31', endsOn: '2028-01-02', precision: 'dates' as const } };
  const sections = toursByYear([row]);
  assert.deepEqual(sections.map(([year]) => year), [2028, 2027, 2026]);
  const [next, middle, first] = sections.map(([, segments]) => segments[0]!);
  assert.equal(next?.left, 0);
  assert.equal(next?.width, 2 / 366 * 100);
  assert.equal(middle?.width, 100);
  assert.ok(Math.abs((first?.left ?? 0) + (first?.width ?? 0) - 100) < 0.00001);
  assert.ok(sections.every(([, segments]) => segments[0]?.row === row));
});

it('includes past tours, sorts by start, and expands month estimates', () => {
  const exact = { tour: { startsOn: '2024-02-29', endsOn: '2024-02-29', precision: 'dates' as const } };
  const estimate = { tour: { startsOn: '2024-02-15', endsOn: '2024-02-15', precision: 'month' as const } };
  const sections = toursByYear([exact, estimate]);
  assert.deepEqual(sections.map(([year]) => year), [2024]);
  assert.deepEqual(sections[0]?.[1].map(({ startsOn, endsOn }) => [startsOn, endsOn]), [
    ['2024-02-01', '2024-02-29'], ['2024-02-29', '2024-02-29'],
  ]);
  assert.deepEqual(toursByYear([]), []);
});

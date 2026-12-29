import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mutationFailure, mutationNavigation } from '../src/mutation-reply.ts';

const page = (path: string) => new URL(path, 'https://admin.example.test');

test('notice changes stay at the same scroll position after a mutation', () => {
  assert.deepEqual(
    mutationNavigation(page('/production/a?part=tasks'), '/production/a?part=tasks&notice=saved'),
    { kind: 'push', href: '/production/a?part=tasks&notice=saved', scroll: false },
  );
  assert.deepEqual(
    mutationNavigation(page('/bookings/tours/a?country=PT'), '/bookings/tours/a?country=PT&notice=saved'),
    { kind: 'push', href: '/bookings/tours/a?country=PT&notice=saved', scroll: false },
  );
});

test('an unchanged URL refreshes without removing the current hash', () => {
  assert.deepEqual(
    mutationNavigation(page('/admin/events/a?part=costs#cost-ledger'), '/admin/events/a?part=costs'),
    { kind: 'refresh' },
  );
});

test('the legacy production section and default dashboard are recognized', () => {
  assert.deepEqual(
    mutationNavigation(page('/production/a?section=tasks'), '/production/a?part=tasks&notice=saved'),
    { kind: 'push', href: '/production/a?part=tasks&notice=saved', scroll: false },
  );
  assert.deepEqual(
    mutationNavigation(page('/admin/events/a'), '/admin/events/a?part=dashboard'),
    { kind: 'push', href: '/admin/events/a?part=dashboard', scroll: false },
  );
});

test('cross-part and cross-page successes still scroll to the destination', () => {
  assert.deepEqual(
    mutationNavigation(page('/admin/events/a?part=tasks'), '/admin/events/a?part=costs'),
    { kind: 'push', href: '/admin/events/a?part=costs', scroll: true },
  );
  assert.deepEqual(
    mutationNavigation(page('/bookings/tours/new'), '/bookings/tours/a?notice=saved'),
    { kind: 'push', href: '/bookings/tours/a?notice=saved', scroll: true },
  );
});

test('mutation destinations cannot navigate to external or executable URLs', () => {
  for (const path of ['//example.com', '/\\example.com', 'https://example.com', 'javascript:void(0)']) {
    assert.equal(mutationNavigation(page('/events'), path), undefined);
  }
});

test('known rejections and version conflicts stay distinct from unconfirmed writes', () => {
  for (const domain of ['bookings', 'production'] as const) {
    assert.equal(mutationFailure(new Error(`${domain} was changed`), domain), 'conflict');
    assert.equal(mutationFailure(new Error(`${domain} was not saved`), domain), 'invalid');
    assert.equal(mutationFailure(new Error('payload is too large'), domain), 'invalid');
    assert.equal(mutationFailure(new TypeError('fetch failed'), domain), 'failed');
    assert.equal(mutationFailure(new Error('request failed'), domain), 'failed');
    assert.equal(mutationFailure(new Error('connection changed during write'), domain), 'failed');
    assert.equal(mutationFailure(undefined, domain), 'failed');
  }
});

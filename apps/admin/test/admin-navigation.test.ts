import assert from 'node:assert/strict';
import { it } from 'node:test';
import { adminLocation } from '../src/admin-navigation.ts';

it('keeps the chooser and account pages outside either workspace', () => {
  for (const path of ['/', '/account/sign-in', '/account/profile', '/bookings-old', '/admin/events-old']) {
    assert.equal(adminLocation(path), null, path);
  }
});

it('routes workspace links and distinguishes individual event tools from the catalog', () => {
  assert.deepEqual(adminLocation('/bookings'), { area: 'bookings', section: 'overview', eventDetail: false });
  assert.deepEqual(adminLocation('/bookings/parties'), { area: 'bookings', section: 'parties', eventDetail: false });
  assert.deepEqual(adminLocation('/bookings/parties/goabase-1'), { area: 'bookings', section: 'parties', eventDetail: false });
  assert.deepEqual(adminLocation('/bookings/artists/avan7'), { area: 'bookings', section: 'artists', eventDetail: false });
  assert.deepEqual(adminLocation('/bookings/mail'), { area: 'bookings', section: 'mail', eventDetail: false });
  for (const path of ['/bookings/tours', '/bookings/tours/new', '/bookings/tours/tour-1']) {
    assert.deepEqual(adminLocation(path), { area: 'bookings', section: 'tours', eventDetail: false });
  }
  assert.deepEqual(adminLocation('/events'), { area: 'events', section: 'overview', eventDetail: false });
  assert.deepEqual(adminLocation('/social'), { area: 'events', section: 'social', eventDetail: false });
  assert.deepEqual(adminLocation('/social/post-1'), { area: 'events', section: 'social', eventDetail: false });
  assert.deepEqual(adminLocation('/finances'), { area: 'events', section: 'finances', eventDetail: false });
  for (const path of ['/admin/events', '/admin/events/new', '/production/new']) {
    assert.deepEqual(adminLocation(path), { area: 'events', section: 'catalog', eventDetail: false });
  }
  for (const path of ['/admin/events/show-123', '/production/show-123', '/production/new-wave']) {
    assert.deepEqual(adminLocation(path), { area: 'events', section: 'catalog', eventDetail: true });
  }
  assert.equal(adminLocation('/admin/artists/example')?.section, 'artists');
  assert.equal(adminLocation('/check-in')?.section, 'scan');
  for (const path of ['/admin/shops', '/admin/shop', '/admin/shop/new', '/admin/shop/product-1']) {
    assert.deepEqual(adminLocation(path), { area: 'shop', section: 'shop', eventDetail: false });
  }
  assert.deepEqual(adminLocation('/admin/orders'), { area: 'shop', section: 'orders', eventDetail: false });
  assert.deepEqual(adminLocation('/admin/shops/dashboard'), { area: 'shop', section: 'overview', eventDetail: false });
});

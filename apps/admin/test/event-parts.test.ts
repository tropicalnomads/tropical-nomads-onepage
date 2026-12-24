import assert from 'node:assert/strict';
import { it } from 'node:test';
import { eventPart } from '../src/event-parts.ts';

it('opens a promoted party on details and ignores ticket and money sections', () => {
  assert.equal(eventPart(undefined, true), 'details');
  assert.equal(eventPart('costs', true), 'details');
  assert.equal(eventPart('sales', true), 'details');
  assert.equal(eventPart('dashboard', true), 'details');
  assert.equal(eventPart('details', true), 'details');
});

it('keeps the full workspace for a party we run', () => {
  assert.equal(eventPart(undefined), 'dashboard');
  assert.equal(eventPart('costs'), 'costs');
  assert.equal(eventPart('lineup'), 'lineup');
  assert.equal(eventPart('social'), 'social');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogMatcher } from '../src/admin/event-catalog.ts';

test('catalog search matches all words across names, venues, and artists, ignoring case and accents', () => {
  const fields = ['Maré Alta', 'Armazém Cultural, Lisboa', 'Márea Azul · DJ Éter'];
  assert.equal(catalogMatcher(' lisboa   MARE ETer ')(...fields), true);
  assert.equal(catalogMatcher('ARMAZE\u0301M azul')(...fields), true);
  assert.equal(catalogMatcher('MARE Porto')(...fields), false);
  assert.equal(catalogMatcher('   ')(...fields), true);
  assert.equal(catalogMatcher('Lisboa')('', '', ''), false);
});

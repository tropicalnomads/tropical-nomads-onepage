import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

function staticallyImportsProduction(source: string): boolean {
  return source.split('\n').some((line) => {
    const trimmed = line.trim();
    if (!trimmed.includes("from 'tropical-nomads-api/production'") && !trimmed.includes('from "tropical-nomads-api/production"')) {
      return false;
    }
    return !trimmed.startsWith('import type ');
  });
}

describe('hosted production pages', () => {
  it('loads the production module only when the admin is not using the API', () => {
    const actions = readFileSync(new URL('../src/production-actions.ts', import.meta.url), 'utf8');
    const route = readFileSync(new URL('../app/api/artist-booking-file/route.ts', import.meta.url), 'utf8');
    assert.equal(staticallyImportsProduction(actions), false);
    assert.equal(staticallyImportsProduction(route), false);
    assert.equal(actions.includes("import('tropical-nomads-api/production')"), true);
    assert.equal(route.includes("import('tropical-nomads-api/production')"), true);
  });
});

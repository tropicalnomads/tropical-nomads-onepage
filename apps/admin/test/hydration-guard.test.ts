import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

it('loads the extension-attribute hydration guard in the admin layout', () => {
  const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
  assert.match(layout, /stripExtensionAttributes/);
  assert.match(layout, /<script dangerouslySetInnerHTML=\{\{ __html: stripExtensionAttributes \+ revealStreamedLoading \}\} \/>/);
});

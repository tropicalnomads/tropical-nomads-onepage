import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPressKits, formatPressKitReport, harvestedPressKits2026 } from '../packages/shared/src/index.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const path = join(root, 'apps/one-pager/public/data/artists.json');
const envelope = JSON.parse(readFileSync(path, 'utf8'));
const applied = applyPressKits(envelope.artists, harvestedPressKits2026);
const next = { ...envelope, count: applied.artists.length, artists: applied.artists };
const temporary = `${path}.tmp`;
writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
renameSync(temporary, path);
console.log(formatPressKitReport(applied.report));
console.log(`count: ${applied.artists.length}`);

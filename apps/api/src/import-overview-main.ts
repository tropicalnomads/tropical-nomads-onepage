import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commitImportOverview } from './production.ts';

const envFile = join(dirname(fileURLToPath(import.meta.url)), '../../../.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const imported = await commitImportOverview({ role: 'admin', actorId: 'sheet-import' });
process.stdout.write(`${imported.length}\n`);

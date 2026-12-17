import { existsSync, lstatSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const adminRoot = join(dirname(fileURLToPath(import.meta.url)), '../apps/admin');
const link = join(adminRoot, 'public');
const target = join(adminRoot, '../web/public');

function linked() {
  try {
    return lstatSync(link).isSymbolicLink();
  } catch {
    return false;
  }
}

if (!existsSync(target)) {
  throw new Error('web public assets are missing');
}

if (existsSync(link) && !linked()) {
  throw new Error('apps/admin/public already exists and is not a link to the web assets');
}

if (!linked()) {
  symlinkSync(target, link, process.platform === 'win32' ? 'junction' : 'dir');
}

if (!existsSync(join(link, 'branding'))) {
  rmSync(link, { recursive: true, force: true });
  throw new Error('admin public link does not reach the branding assets');
}

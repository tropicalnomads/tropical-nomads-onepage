import { copyFileSync, lstatSync, mkdirSync, readdirSync, realpathSync, statSync, symlinkSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const adminRoot = join(dirname(fileURLToPath(import.meta.url)), '../apps/admin');
const adminPublic = join(adminRoot, 'public');
const webPublic = join(adminRoot, '../web/public');
const assets = readdirSync(webPublic);

function pointsAt(link, target) {
  return lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink() &&
    realpathSync(link) === realpathSync(target);
}

// Migrate the previous whole-directory alias without changing its target.
if (lstatSync(adminPublic, { throwIfNoEntry: false })?.isSymbolicLink()) {
  if (!pointsAt(adminPublic, webPublic)) throw new Error('Unexpected apps/admin/public symlink');
  unlinkSync(adminPublic);
}
mkdirSync(adminPublic, { recursive: true });

for (const name of assets) {
  // The admin App Router owns /manifest.webmanifest on this origin.
  if (name === 'manifest.webmanifest') continue;
  const destination = join(adminPublic, name);
  const target = join(webPublic, name);
  if (statSync(target).isDirectory()) {
    if (!pointsAt(destination, target)) {
      symlinkSync(target, destination, process.platform === 'win32' ? 'junction' : 'dir');
    }
  } else {
    if (pointsAt(destination, target)) unlinkSync(destination);
    if (lstatSync(destination, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error(`Unexpected admin public symlink: ${name}`);
    }
    copyFileSync(target, destination);
  }
}

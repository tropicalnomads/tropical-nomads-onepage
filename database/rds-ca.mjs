import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const imageRdsCaPath = '/etc/ssl/rds-global-bundle.pem';
export const localRdsCaPath = resolve(dirname(fileURLToPath(import.meta.url)), 'rds-eu-central-1-bundle.pem.local');

export function readRdsCa() {
  const path = [imageRdsCaPath, localRdsCaPath].find((candidate) => existsSync(candidate));
  return path ? { ca: readFileSync(path, 'utf8') } : {};
}

import type { MetadataRoute } from 'next';
import { adminManifest } from '../src/pwa.ts';

export default function manifest(): MetadataRoute.Manifest {
  return adminManifest;
}

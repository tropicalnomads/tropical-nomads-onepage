import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
const envPath = join(repoRoot, '.env');
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const nextConfig: NextConfig = {
  env: { API_BASE_URL: process.env.API_BASE_URL },
  reactStrictMode: true,
  typedRoutes: false,
  poweredByHeader: false,
  transpilePackages: ['tropical-nomads-shared'],
  outputFileTracingRoot: repoRoot,
};

export default nextConfig;

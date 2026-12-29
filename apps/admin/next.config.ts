import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import { adminImageRewrites } from './src/image-rewrites.ts';

const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
const envPath = [
  join(process.cwd(), envFile),
  join(process.cwd(), '../..', envFile),
  join(dirname(fileURLToPath(import.meta.url)), '../..', envFile),
].find((candidate) => existsSync(candidate));
if (envPath) {
  process.loadEnvFile(envPath);
}
const repoRoot = existsSync(join(process.cwd(), 'pnpm-workspace.yaml')) ? process.cwd() : join(process.cwd(), '../..');

const nextConfig: NextConfig = {
  env: {
    API_BASE_URL: process.env.API_BASE_URL,
    COGNITO_REGION: process.env.COGNITO_REGION,
    COGNITO_USER_POOL_ID: process.env.COGNITO_USER_POOL_ID,
    COGNITO_CLIENT_ID: process.env.COGNITO_CLIENT_ID,
    COGNITO_HOSTED_DOMAIN: process.env.COGNITO_HOSTED_DOMAIN,
    COGNITO_REDIRECT_URI: process.env.COGNITO_REDIRECT_URI,
    COGNITO_GOOGLE: process.env.COGNITO_GOOGLE,
    COGNITO_APPLE: process.env.COGNITO_APPLE,
  },
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: '24mb',
    },
  },
  typedRoutes: false,
  poweredByHeader: false,
  // Bundle S3 with the admin server: Amplify omits Turbopack's workspace symlink for the external SDK.
  transpilePackages: ['tropical-nomads-shared', 'tropical-nomads-api', 'tropical-nomads-account', '@aws-sdk/client-s3'],
  outputFileTracingRoot: repoRoot,
  async headers() {
    return [{
      source: '/social-reminders-sw.js',
      headers: [{ key: 'Cache-Control', value: 'no-store' }, { key: 'X-Content-Type-Options', value: 'nosniff' }],
    }];
  },
  async rewrites() {
    return adminImageRewrites(process.env.NODE_ENV);
  },
};

export default nextConfig;

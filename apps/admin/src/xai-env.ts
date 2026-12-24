import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

function envCandidates(): string[] {
  const file = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
  return [
    join(process.cwd(), file),
    join(process.cwd(), '..', '..', file),
  ];
}

function readEnvFile(): NodeJS.Dict<string> | undefined {
  for (const path of envCandidates()) {
    if (!existsSync(path)) continue;
    return parseEnv(readFileSync(path, 'utf8'));
  }
  return undefined;
}

export function ensureXaiEnv(): void {
  if (process.env.XAI_API_KEY?.trim()) return;
  const parsed = readEnvFile();
  const key = parsed?.XAI_API_KEY?.trim() ?? '';
  if (key !== '') process.env.XAI_API_KEY = key;
  const baseUrl = parsed?.XAI_BASE_URL?.trim() ?? '';
  if (baseUrl !== '' && !process.env.XAI_BASE_URL?.trim()) process.env.XAI_BASE_URL = baseUrl;
}

export function xaiApiKey(): string | undefined {
  ensureXaiEnv();
  const key = process.env.XAI_API_KEY?.trim() ?? '';
  return key === '' ? undefined : key;
}

export function xaiBaseUrl(fallback: string): string {
  ensureXaiEnv();
  const configured = process.env.XAI_BASE_URL?.trim() ?? '';
  return configured === '' ? fallback : configured.replace(/\/$/, '');
}

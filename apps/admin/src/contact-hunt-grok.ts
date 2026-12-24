import { aiModelId } from './ai-model';
import { xaiApiKey, xaiBaseUrl } from './xai-env';

const defaultBaseUrl = 'https://api.grok.com/v1';

export interface ContactHuntQuery {
  title: string;
  organizer?: string;
  city: string;
  country: string;
  sourceUrl?: string;
}

function apiKey(): string | undefined {
  return xaiApiKey();
}

function baseUrl(): string {
  return xaiBaseUrl(defaultBaseUrl);
}

function responseText(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }
  const record = body as Record<string, unknown>;
  if (typeof record.output_text === 'string' && record.output_text.trim() !== '') {
    return record.output_text.trim();
  }
  if (!Array.isArray(record.output)) {
    return undefined;
  }
  for (const item of record.output) {
    if (typeof item !== 'object' || item === null || !('content' in item) || !Array.isArray(item.content)) {
      continue;
    }
    for (const part of item.content) {
      if (typeof part === 'object' && part !== null && 'text' in part && typeof part.text === 'string' && part.text.trim() !== '') {
        return part.text.trim();
      }
    }
  }
  return undefined;
}

export function contactHuntConfigured(): boolean {
  return apiKey() !== undefined;
}

export async function searchContactPages(query: ContactHuntQuery): Promise<string[]> {
  const key = apiKey();
  if (!key) {
    return [];
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(`${baseUrl()}/responses`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: aiModelId,
        store: false,
        reasoning: { effort: 'none' },
        tools: [{ type: 'web_search' }],
        input: [{
          role: 'user',
          content: [{
            type: 'input_text',
            text: [
              'Find public pages that list the organizer email or Instagram profile for this party.',
              'Return only JSON: {"urls":["https://..."]}.',
              'Use at most 3 https URLs. Prefer the organizer site, Linktree, Facebook about page, or the party listing.',
              'Do not invent URLs.',
              `Party: ${query.title}`,
              query.organizer ? `Organizer: ${query.organizer}` : '',
              `Place: ${query.city}, ${query.country}`,
              query.sourceUrl ? `Goabase: ${query.sourceUrl}` : '',
            ].filter((line) => line !== '').join('\n'),
          }],
        }],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      return [];
    }
    return urlsFromText(responseText(await response.json()) ?? '');
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function urlsFromText(value: string): string[] {
  const found = new Set<string>();
  const jsonMatch = /\{[\s\S]*\}/.exec(value);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as { urls?: unknown };
      if (Array.isArray(parsed.urls)) {
        for (const item of parsed.urls) {
          if (typeof item === 'string' && item.startsWith('https://')) {
            found.add(item.slice(0, 300));
          }
        }
      }
    } catch {
      // Fall through to URL scanning when the model wraps the JSON in prose.
    }
  }
  for (const match of value.matchAll(/https:\/\/[^\s"'<>]+/g)) {
    found.add(match[0].replace(/[)\].,]+$/, '').slice(0, 300));
  }
  return [...found].slice(0, 3);
}

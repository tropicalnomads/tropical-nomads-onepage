import { aiModelId } from './ai-model';
import { xaiApiKey, xaiBaseUrl } from './xai-env';

const defaultBaseUrl = 'https://api.grok.com/v1';
const captionModel = aiModelId;

export interface CaptionRewriteInput {
  caption: string;
  language: 'en' | 'pt';
  instruction?: string;
  postName?: string;
  postType?: string;
  scheduledOn?: string;
  hour?: string;
  eventTitle?: string;
  artistName?: string;
  artistBio?: string;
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

export function captionRewriteConfigured(): boolean {
  return apiKey() !== undefined;
}

export async function rewriteCaptionWithGrok(input: CaptionRewriteInput): Promise<string | undefined> {
  const key = apiKey();
  if (!key) {
    return undefined;
  }
  const language = input.language === 'pt' ? 'Portuguese' : 'English';
  const instruction = input.instruction?.trim() || 'Regenerate the caption in the house style.';
  const facts = [
    input.postName ? `Post: ${input.postName}` : '',
    input.postType ? `Type: ${input.postType}` : '',
    input.eventTitle ? `Event: ${input.eventTitle}` : '',
    input.scheduledOn ? `Date: ${input.scheduledOn}` : '',
    input.hour ? `Hour: ${input.hour}` : '',
    input.artistName ? `Artist: ${input.artistName}` : '',
    input.artistBio ? `Artist bio: ${input.artistBio}` : '',
  ].filter((line) => line !== '').join('\n');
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
        model: captionModel,
        store: false,
        reasoning: { effort: 'none' },
        input: [{
          role: 'user',
          content: [{
            type: 'input_text',
            text: [
              `Rewrite this ${language} Instagram caption in the Tropical Nomads / Psy Groove house style.`,
              'Keep the facts, date, venue, lineup, extras, limited-capacity line, ticket line, and hashtags unless the instruction asks to change them.',
              'Use a short headline, a vivid paragraph, then the emoji info block.',
              'Return only the caption.',
              facts ? `Known facts:\n${facts}` : '',
              `User instruction: ${instruction}`,
              `Current caption:\n${input.caption.trim() || '(empty)'}`,
            ].filter((line) => line !== '').join('\n\n'),
          }],
        }],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      return undefined;
    }
    return responseText(await response.json());
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

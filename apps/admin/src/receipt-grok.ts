import type { ProductionCurrency } from 'tropical-nomads-shared';
import {
  readReceiptSuggestion,
  receiptPrompt,
  receiptResponseSchema,
  type ReceiptImageType,
  type ReceiptReadResult,
} from './receipt-read';

const defaultBaseUrl = 'https://api.grok.com/v1';
const receiptModel = 'grok-4.3';

function apiKey(): string | undefined {
  const key = process.env.XAI_API_KEY?.trim() ?? '';
  return key === '' ? undefined : key;
}

function baseUrl(): string {
  const configured = process.env.XAI_BASE_URL?.trim() ?? '';
  return configured === '' ? defaultBaseUrl : configured.replace(/\/$/, '');
}

function responseText(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const record = body as Record<string, unknown>;
  if (typeof record.output_text === 'string' && record.output_text.trim() !== '') return record.output_text;
  if (!Array.isArray(record.output)) return undefined;
  for (const item of record.output) {
    if (typeof item !== 'object' || item === null || !('content' in item) || !Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (typeof part === 'object' && part !== null && 'text' in part && typeof part.text === 'string' && part.text.trim() !== '') {
        return part.text;
      }
    }
  }
  return undefined;
}

export async function readReceiptWithGrok(
  image: { type: ReceiptImageType; bytes: Uint8Array },
  eventCurrency: ProductionCurrency,
): Promise<ReceiptReadResult> {
  const key = apiKey();
  if (!key) return { ok: false, error: 'unconfigured' };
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
        model: receiptModel,
        store: false,
        reasoning: { effort: 'none' },
        input: [{
          role: 'user',
          content: [
            { type: 'input_image', image_url: `data:${image.type};base64,${Buffer.from(image.bytes).toString('base64')}`, detail: 'high' },
            { type: 'input_text', text: receiptPrompt(eventCurrency) },
          ],
        }],
        text: {
          format: {
            type: 'json_schema',
            name: 'receipt_expense',
            schema: receiptResponseSchema(),
            strict: true,
          },
        },
      }),
      signal: controller.signal,
    });
    if (!response.ok) return { ok: false, error: 'failed' };
    const body: unknown = await response.json();
    const raw = responseText(body);
    if (!raw) return { ok: false, error: 'unreadable' };
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'unreadable' };
    }
    const suggestion = readReceiptSuggestion(parsed, eventCurrency);
    return suggestion ? { ok: true, suggestion } : { ok: false, error: 'unreadable' };
  } catch {
    return { ok: false, error: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}

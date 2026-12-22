import { costCategories, productionCurrencies, type CostCategory, type ProductionCurrency } from 'tropical-nomads-shared';

export const receiptImageLimit = 1_500_000;
export const receiptImageTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ReceiptImageType = (typeof receiptImageTypes)[number];

export interface ReceiptSuggestion {
  description?: string;
  category?: CostCategory;
  actual?: string;
  currency?: string;
  date?: string;
  hasInvoice: boolean;
  currencyMismatch: boolean;
}

export type ReceiptReadResult =
  | { ok: true; suggestion: ReceiptSuggestion }
  | { ok: false; error: 'denied' | 'unconfigured' | 'invalidImage' | 'unreadable' | 'failed' };

const receiptSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['description', 'category', 'amount', 'currency', 'date', 'hasInvoice'],
  properties: {
    description: { type: 'string' },
    category: { type: 'string' },
    amount: { type: 'string' },
    currency: { type: 'string' },
    date: { type: 'string' },
    hasInvoice: { type: 'boolean' },
  },
} as const;

export function receiptImageType(bytes: Uint8Array): ReceiptImageType | undefined {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return 'image/webp';
  return undefined;
}

export function readReceiptImage(bytes: Uint8Array): { type: ReceiptImageType; bytes: Uint8Array } | undefined {
  if (bytes.byteLength === 0 || bytes.byteLength > receiptImageLimit) return undefined;
  const type = receiptImageType(bytes);
  return type ? { type, bytes } : undefined;
}

function text(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (trimmed === '' || trimmed.length > max) return undefined;
  return trimmed;
}

function amountText(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const raw = typeof value === 'number' ? String(value) : value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return undefined;
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount < 0) return undefined;
  return raw.includes('.') ? raw : `${raw}.00`.replace(/\.00$/, '');
}

function currencyCode(value: unknown): string | undefined {
  const code = text(value, 3)?.toUpperCase();
  return code && /^[A-Z]{3}$/.test(code) ? code : undefined;
}

function receiptDate(value: unknown): string | undefined {
  const raw = text(value, 10);
  if (!raw || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined;
  const date = new Date(`${raw}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === raw ? raw : undefined;
}

export function readReceiptSuggestion(value: unknown, eventCurrency: ProductionCurrency): ReceiptSuggestion | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const description = text(record.description, 160);
  const category = costCategories.find((item) => item === record.category);
  const currency = currencyCode(record.currency);
  const amount = amountText(record.amount);
  const date = receiptDate(record.date);
  const currencyMismatch = currency !== undefined && currency !== eventCurrency;
  const suggestion: ReceiptSuggestion = {
    hasInvoice: record.hasInvoice === true,
    currencyMismatch,
    ...(description ? { description } : {}),
    ...(category ? { category } : {}),
    ...(currency ? { currency } : {}),
    ...(date ? { date } : {}),
    ...(!currencyMismatch && amount ? { actual: amount } : {}),
  };
  if (!suggestion.description && !suggestion.category && !suggestion.actual && !suggestion.date && !suggestion.currencyMismatch) {
    return undefined;
  }
  return suggestion;
}

export function receiptPrompt(eventCurrency: ProductionCurrency): string {
  return [
    'Read this receipt or invoice photo for an event expense.',
    `The event currency is ${eventCurrency}.`,
    `Choose category from: ${costCategories.join(', ')}.`,
    'Return the merchant or a short description, the total amount as a plain number with up to two decimals, the ISO currency, the date as YYYY-MM-DD, and whether the image is an invoice or receipt.',
    'If a field is unreadable, return an empty string for it. Do not invent a payer.',
  ].join(' ');
}

export function receiptResponseSchema(): typeof receiptSchema {
  return receiptSchema;
}

export function eventCurrency(value: string): ProductionCurrency | undefined {
  return productionCurrencies.find((currency) => currency === value);
}

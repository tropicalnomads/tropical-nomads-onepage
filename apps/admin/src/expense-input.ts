import { costCategories, type CostCategory, type MoneyLine, type Production } from 'tropical-nomads-shared';

function field(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

export function readExpenseAmount(raw: string): { cents?: number } | { error: 'amountFormat' } {
  const cents = amount(raw.trim());
  if (Number.isNaN(cents)) return { error: 'amountFormat' };
  return cents === undefined ? {} : { cents };
}

function amount(raw: string): number | undefined {
  if (!raw) return undefined;
  const parts = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(raw);
  if (!parts) return NaN;
  const cents = Number(parts[1]) * 100 + Number((parts[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : NaN;
}

function validDate(raw: string): boolean {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const date = new Date(`${raw}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === raw;
}

export function readExpense(data: FormData) {
  const description = field(data, 'description');
  const walletId = field(data, 'walletId');
  const category = costCategories.find((item) => item === field(data, 'category'));
  const at = field(data, 'at');
  const forecast = readExpenseAmount(field(data, 'forecast'));
  const actual = readExpenseAmount(field(data, 'actual'));
  const forecastCents = 'error' in forecast ? NaN : forecast.cents;
  const actualCents = 'error' in actual ? NaN : actual.cents;
  if (!description || !walletId || !category) return { error: 'required' } as const;
  if (at && !validDate(at)) return { error: 'invalidDate' } as const;
  if (Number.isNaN(forecastCents) || Number.isNaN(actualCents)) return { error: 'amountFormat' } as const;
  if (forecastCents === undefined && actualCents === undefined) return { error: 'amountRequired' } as const;
  return {
    line: {
      kind: 'outflow',
      description,
      walletId,
      category,
      at,
      hasInvoice: data.get('hasInvoice') === 'on',
      ...(forecastCents === undefined ? {} : { forecastCents }),
      ...(actualCents === undefined ? {} : { actualCents }),
    },
  } as const;
}

export type ExpenseResult = NonNullable<ReturnType<typeof readExpense>['error']> | 'saved' | 'removed' | 'conflict' | 'failed';

export function expenseCategory(line: MoneyLine): CostCategory {
  return line.category ?? 'operations';
}

export function expenseLedger({ lines, wallets }: Pick<Production, 'lines' | 'wallets'>) {
  const rows = lines.filter((line) => line.kind === 'outflow').reverse();
  const payerNames = new Map(wallets.map((wallet) => [wallet.id, wallet.name]));
  const categories = new Map<CostCategory, { category: CostCategory; forecast: number; actual: number }>();
  let forecast = 0;
  let actual = 0;
  for (const line of rows) {
    const category = expenseCategory(line);
    const totals = categories.get(category) ?? { category, forecast: 0, actual: 0 };
    const recorded = line.actualCents ?? 0;
    const expected = line.forecastCents ?? recorded;
    totals.forecast += expected;
    totals.actual += recorded;
    categories.set(category, totals);
    forecast += expected;
    actual += recorded;
  }
  return {
    rows,
    payerNames,
    forecast,
    actual,
    categories: [...categories.values()].sort((a, b) => b.forecast - a.forecast || b.actual - a.actual),
  };
}

export function expenseMatches(
  line: MoneyLine,
  filters: { query: string; category: string; status: string },
  searchable: readonly string[],
): boolean {
  if (filters.category && filters.category !== expenseCategory(line)) return false;
  const status = line.actualCents === undefined ? 'forecast' : 'actual';
  if (filters.status && filters.status !== status) return false;
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const haystack = normalize([line.description, line.at, ...searchable].join(' '));
  return normalize(filters.query).trim().split(/\s+/).every((word) => haystack.includes(word));
}

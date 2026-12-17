import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MoneyLine } from 'tropical-nomads-shared';
import { expenseLedger, expenseMatches, readExpense, readExpenseAmount } from '../src/expense-input.ts';

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ description: ' Lighting ', walletId: 'ana', category: 'audiovisual', ...values })) {
    data.set(key, value);
  }
  return data;
}

function line(values: Partial<MoneyLine>): MoneyLine {
  return { id: 'legacy', kind: 'outflow', walletId: 'ana', description: 'Som e iluminação', source: 'app', at: '', hasInvoice: false, ...values };
}

describe('expense entry', () => {
  it('accepts both decimal separators, explicit zero, and actual- or forecast-only amounts', () => {
    assert.deepEqual(readExpense(form({ forecast: '40,5', actual: '0.00', at: '2028-02-29', hasInvoice: 'on' })).line, {
      kind: 'outflow', walletId: 'ana', category: 'audiovisual', description: 'Lighting',
      forecastCents: 4050, actualCents: 0, at: '2028-02-29', hasInvoice: true,
    });
    assert.equal(readExpense(form({ forecast: '12.34' })).line?.actualCents, undefined);
    assert.equal(readExpense(form({ actual: '12,34' })).line?.forecastCents, undefined);
    assert.deepEqual(readExpenseAmount(' 10,5 '), { cents: 1050 });
    assert.deepEqual(readExpenseAmount(''), {});
    assert.deepEqual(readExpenseAmount('1.234,56'), { error: 'amountFormat' });
  });

  it('rejects missing fields, impossible dates, and ambiguous or invalid amounts', () => {
    assert.equal(readExpense(form({ description: ' ', actual: '1' })).error, 'required');
    assert.equal(readExpense(form({ category: 'not-a-category', actual: '1' })).error, 'required');
    assert.equal(readExpense(form({ walletId: '', actual: '1' })).error, 'required');
    assert.equal(readExpense(form({ at: '2026-02-29', actual: '1' })).error, 'invalidDate');
    assert.equal(readExpense(form({})).error, 'amountRequired');
    for (const raw of ['12.345', '12,345', '1.234,56', '-1', '1e3', '€2', '90071992547410']) {
      assert.equal(readExpense(form({ actual: raw })).error, 'amountFormat', raw);
    }
  });
});

describe('expense ledger', () => {
  it('lists only expenses and preserves app settlement rules and zero-value categories', () => {
    const expenses = [
      line({ id: 'plan', category: 'art', forecastCents: 100 }),
      line({ id: 'actual-only', category: 'art', actualCents: 200 }),
      line({ id: 'both', category: 'venue', forecastCents: 500, actualCents: 700 }),
      line({ id: 'legacy-uncategorized', actualCents: 300 }),
      line({ id: 'zero', category: 'transport', actualCents: 0 }),
      line({ id: 'income', kind: 'inflow', forecastCents: 10_000, actualCents: 10_000 }),
      line({ id: 'transfer', kind: 'transfer', actualCents: 100 }),
    ];
    const { rows, forecast, actual, categories } = expenseLedger({ lines: expenses, wallets: [] });
    assert.deepEqual(rows.map(({ id }) => id), ['zero', 'legacy-uncategorized', 'both', 'actual-only', 'plan']);
    assert.equal(forecast, 1100);
    assert.equal(actual, 1200);
    assert.deepEqual(categories, [
      { category: 'venue', forecast: 500, actual: 700 },
      { category: 'operations', forecast: 300, actual: 300 },
      { category: 'art', forecast: 300, actual: 200 },
      { category: 'transport', forecast: 0, actual: 0 },
    ]);
  });

  it('combines accent-insensitive search with category and amount status', () => {
    const expense = line({ at: '2026-12-17', actualCents: 0 });
    const filters = { query: 'ILUMINACAO ana 2026', category: 'operations', status: 'actual' };
    assert.equal(expenseMatches(expense, filters, ['Ana']), true);
    assert.equal(expenseMatches(expense, { ...filters, status: 'forecast' }, ['Ana']), false);
    assert.equal(expenseMatches(expense, { ...filters, category: 'art' }, ['Ana']), false);
    assert.equal(expenseMatches(expense, { ...filters, query: '   ' }, []), true);
  });
});

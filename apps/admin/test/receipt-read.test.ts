import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readReceiptImage, readReceiptSuggestion } from '../src/receipt-read.ts';

describe('receipt reading', () => {
  it('keeps a valid suggestion and drops unknown categories and bad amounts', () => {
    assert.deepEqual(readReceiptSuggestion({
      description: '  Stage lighting rental ',
      category: 'audiovisual',
      amount: '40,50',
      currency: 'eur',
      date: '2026-12-17',
      hasInvoice: true,
    }, 'EUR'), {
      description: 'Stage lighting rental',
      category: 'audiovisual',
      actual: '40.50',
      currency: 'EUR',
      date: '2026-12-17',
      hasInvoice: true,
      currencyMismatch: false,
    });
    assert.deepEqual(readReceiptSuggestion({
      description: 'Taxi',
      category: 'travel',
      amount: '1.234,56',
      currency: 'EUR',
      date: '2026-02-29',
      hasInvoice: false,
    }, 'EUR'), {
      description: 'Taxi',
      currency: 'EUR',
      hasInvoice: false,
      currencyMismatch: false,
    });
  });

  it('does not fill the amount when the receipt currency is not the event currency', () => {
    assert.deepEqual(readReceiptSuggestion({
      description: 'Padaria',
      category: 'food',
      amount: '18.00',
      currency: 'BRL',
      date: '2026-12-01',
      hasInvoice: true,
    }, 'EUR'), {
      description: 'Padaria',
      category: 'food',
      currency: 'BRL',
      date: '2026-12-01',
      hasInvoice: true,
      currencyMismatch: true,
    });
  });

  it('accepts jpeg, png, and webp bytes and rejects other files', () => {
    assert.equal(readReceiptImage(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))?.type, 'image/jpeg');
    assert.equal(readReceiptImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))?.type, 'image/png');
    assert.equal(readReceiptImage(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))?.type, 'image/webp');
    assert.equal(readReceiptImage(Uint8Array.from([0x00, 0x01, 0x02])), undefined);
    assert.equal(readReceiptImage(new Uint8Array()), undefined);
  });
});

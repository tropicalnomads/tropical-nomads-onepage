import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { settleShow, type MoneyLine, type Production } from 'tropical-nomads-shared';
import { readTransfer, recordedTransfers, settlementTransfers } from '../src/balance-transfers.ts';

function transfer(fields: Record<string, string> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ walletId: 'ana', counterWalletId: 'gui', actual: '12,30', at: '2028-02-29', ...fields })) {
    data.set(key, value);
  }
  return readTransfer(data);
}

function line(fields: Partial<MoneyLine>): MoneyLine {
  return { id: 'legacy', kind: 'inflow', walletId: 'ana', description: '', source: 'app', at: '', hasInvoice: false, ...fields };
}

describe('balance transfers', () => {
  it('parses positive amounts with either decimal separator and checks date and direction', () => {
    assert.deepEqual(transfer({ description: '  Reimbursement  ' }).line, {
      kind: 'transfer', walletId: 'ana', counterWalletId: 'gui', actualCents: 1230,
      at: '2028-02-29', description: 'Reimbursement', hasInvoice: false,
    });
    assert.equal(transfer({ actual: '0.01', at: '' }).line?.actualCents, 1);
    assert.equal(transfer({ counterWalletId: '' }).error, 'chooseWallets');
    assert.equal(transfer({ counterWalletId: 'ana' }).error, 'sameWallet');
    assert.equal(transfer({ at: '2026-02-29' }).error, 'invalidDate');
    for (const actual of ['', '0', '-1', '1e3', '1,234', '1.234,56', '90071992547410']) {
      assert.equal(transfer({ actual }).error, 'invalidAmount', actual);
    }
  });

  it('uses actual wallet positions and preserves event revenue, expenses and transfer history', () => {
    const wallets: Production['wallets'] = [
      { id: 'ana', name: 'Ana', kind: 'person' },
      { id: 'gui', name: 'Gui', kind: 'person' },
    ];
    const lines = [
      line({ actualCents: 5000 }),
      line({ kind: 'outflow', walletId: 'gui', actualCents: 7000 }),
      line({ id: 'first', kind: 'transfer', counterWalletId: 'gui', actualCents: 1000 }),
      line({ id: 'second', kind: 'transfer', counterWalletId: 'gui', actualCents: 500 }),
      line({ kind: 'outflow', walletId: 'gui', forecastCents: 9000 }),
    ];
    const afterTransfer = settleShow({ wallets, lines } as Production);
    assert.equal(afterTransfer.realInCents, 5000);
    assert.equal(afterTransfer.realOutCents, 7000);
    assert.deepEqual(settlementTransfers(afterTransfer.wallets), {
      transfers: [{ from: 'ana', to: 'gui', cents: 3500 }], stillHeld: 0, stillUncovered: 2000,
    });
    assert.deepEqual(recordedTransfers(lines).map(({ id }) => id), ['second', 'first']);
  });

  it('splits reimbursements across wallets and leaves any surplus unallocated', () => {
    const wallets = [
      { walletId: 'a', balanceCents: 800 }, { walletId: 'b', balanceCents: 400 },
      { walletId: 'c', balanceCents: -100 }, { walletId: 'd', balanceCents: -950 },
      { walletId: 'e', balanceCents: 0 },
    ];
    assert.deepEqual(settlementTransfers(wallets), {
      transfers: [{ from: 'a', to: 'c', cents: 100 }, { from: 'a', to: 'd', cents: 700 }, { from: 'b', to: 'd', cents: 250 }],
      stillHeld: 150, stillUncovered: 0,
    });
    assert.deepEqual(settlementTransfers([]), { transfers: [], stillHeld: 0, stillUncovered: 0 });
  });
});

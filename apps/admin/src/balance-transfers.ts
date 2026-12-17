import { type Production } from 'tropical-nomads-shared';

function field(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

export function readTransfer(data: FormData) {
  const walletId = field(data, 'walletId');
  const counterWalletId = field(data, 'counterWalletId');
  if (!walletId || !counterWalletId) return { error: 'chooseWallets' } as const;
  if (walletId === counterWalletId) return { error: 'sameWallet' } as const;
  const parts = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(field(data, 'actual'));
  const actualCents = parts ? Number(parts[1]) * 100 + Number((parts[2] ?? '').padEnd(2, '0')) : NaN;
  if (!Number.isSafeInteger(actualCents) || actualCents <= 0) return { error: 'invalidAmount' } as const;
  const at = field(data, 'at');
  if (at) {
    const date = new Date(`${at}T00:00:00Z`);
    if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(at) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== at) {
      return { error: 'invalidDate' } as const;
    }
  }
  return { line: { kind: 'transfer', walletId, counterWalletId, actualCents, at, description: field(data, 'description'), hasInvoice: false } } as const;
}

export type TransferResult = NonNullable<ReturnType<typeof readTransfer>['error']> | 'saved' | 'conflict' | 'failed';

export function settlementTransfers(wallets: readonly { walletId: string; balanceCents: number }[]) {
  const senders = wallets.filter((wallet) => wallet.balanceCents > 0).map((wallet) => ({ id: wallet.walletId, left: wallet.balanceCents }));
  const receivers = wallets.filter((wallet) => wallet.balanceCents < 0).map((wallet) => ({ id: wallet.walletId, left: -wallet.balanceCents }));
  const transfers: { from: string; to: string; cents: number }[] = [];
  let senderIndex = 0;
  let receiverIndex = 0;
  while (senderIndex < senders.length && receiverIndex < receivers.length) {
    const sender = senders[senderIndex];
    const receiver = receivers[receiverIndex];
    const cents = Math.min(sender.left, receiver.left);
    transfers.push({ from: sender.id, to: receiver.id, cents });
    sender.left -= cents;
    receiver.left -= cents;
    if (sender.left === 0) senderIndex += 1;
    if (receiver.left === 0) receiverIndex += 1;
  }
  return { transfers, stillHeld: senders.reduce((sum, wallet) => sum + wallet.left, 0), stillUncovered: receivers.reduce((sum, wallet) => sum + wallet.left, 0) };
}

export function recordedTransfers(lines: Production['lines']) {
  return lines.filter((line) => line.kind === 'transfer').reverse();
}

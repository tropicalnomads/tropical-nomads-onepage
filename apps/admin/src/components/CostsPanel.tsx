'use client';

import { Camera, ImageUp, Plus, ReceiptText, Search, X } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { costCategories, type CostCategory, type Production } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { expenseCategory, expenseLedger, expenseMatches, readExpense, readExpenseAmount, type ExpenseResult } from '../expense-input';
import { removeExpense, readReceiptAction, saveExpense, updateExpenseAmount, updateExpenseDetail } from '../production-actions';
import type { ReceiptReadResult, ReceiptSuggestion } from '../receipt-read';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { aiModelLabel } from '../ai-model';
import { MutationSubmit, ProductionMutationForm, useMutationLock } from './AdminMutationForm';
import { PendingIcon, PendingLabel } from './AdminPending';

const copy = {
  en: {
    eyebrow: 'Costs workspace', title: 'Event expenses',
    intro: 'Plan spending, record actual costs, and see where the event budget goes.',
    forecast: 'Forecast', actual: 'Actual', difference: 'Actual − forecast',
    totalsHint: 'Totals cover all expenses. An actual amount counts toward the forecast total when no estimate was entered.',
    add: 'Add expense', close: 'Close', save: 'Save expense', saving: 'Saving…', description: 'Description',
    descriptionExample: 'e.g. Stage lighting rental', payer: 'Payer', choosePayer: 'Select a payer',
    category: 'Category', chooseCategory: 'Select a category', date: 'Expense date (optional)',
    invoice: 'Invoice received', noInvoice: 'No invoice', amountHint: 'Enter at least one amount. Leave actual blank if it isn’t known yet. Use a decimal point or comma, without thousands separators.',
    photo: 'Take a photo of the receipt', upload: 'Upload receipt image', shortPhoto: 'Take photo', shortUpload: 'Upload image', reading: 'Reading receipt…',
    receiptHelp: 'The photo fills the form. Check the fields, choose the payer, then save.',
    model: 'Model',
    receiptReady: 'Receipt read. Check the fields before saving.',
    receiptCurrency: 'This receipt is in {currency}. Enter the amount in {eventCurrency} yourself.',
    receiptDenied: 'Only an admin can read a receipt.',
    receiptUnconfigured: 'Receipt reading is not configured. Enter the expense manually.',
    receiptInvalid: 'Use a JPEG, PNG, or WebP photo of the receipt.',
    receiptUnreadable: 'Could not read that receipt. Enter the expense manually.',
    receiptFailed: 'Could not read the receipt. Enter the expense manually.',
    categoriesTitle: 'Category totals', categoriesEmpty: 'Category totals will appear after you add an expense.',
    records: 'Expense records', edit: 'Edit', editHint: 'Double-click or press Enter on a field to edit it. Click the invoice label to switch it. Press Enter to save.',
    touchEditHint: 'Tap a field to edit it or the invoice label to switch it.', search: 'Search expenses', searchExample: 'Description, payer, category or date',
    status: 'Status', allCategories: 'All categories', allStatuses: 'All statuses',
    forecastOnly: 'Forecast only', actualRecorded: 'Actual recorded', clear: 'Clear filters',
    empty: 'No expenses yet. Use Add expense to record a forecast or an actual cost.',
    noMatches: 'No expenses match these filters.', untitled: 'Untitled expense', missingPayer: 'Unknown payer',
    remove: 'Remove', cancel: 'Cancel', removing: 'Removing…', confirm: 'Remove this expense from the event?',
    linked: 'This expense came from a task. Removing it will move that task back to “To pay”.',
    noPayers: 'No payers are configured for this event. Add a wallet below.',
    wallets: 'Wallets',
    walletName: 'Wallet name',
    addWallet: 'Add wallet',
    budget: 'Budget',
    ticketGoal: 'Ticket goal',
    savePlan: 'Save budget',
    saved: 'Expense saved.', removed: 'Expense removed.',
    required: 'Enter a description and select a category and payer.',
    invalidDate: 'Enter a valid date.',
    amountRequired: 'Enter a forecast amount, an actual amount, or both.',
    amountFormat: 'Use a non-negative amount with up to two decimal places, without thousands separators.',
    conflict: 'The event changed while you were working. Review the refreshed expenses before trying again.',
    failed: 'Could not confirm the change. Refresh and check the expense records before trying again.',
    categories: {
      food: 'Food', art: 'Art', audiovisual: 'Audiovisual', decor: 'Decor', lineup: 'Lineup', marketing: 'Marketing',
      operations: 'Operations', transport: 'Transport', venue: 'Venue', accommodation: 'Accommodation',
    } satisfies Record<CostCategory, string>,
  },
  pt: {
    eyebrow: 'Área de custos', title: 'Despesas do evento',
    intro: 'Planeia os gastos, regista os custos reais e vê para onde vai o orçamento do evento.',
    forecast: 'Previsão', actual: 'Real', difference: 'Real − previsão',
    totalsHint: 'Os totais incluem todas as despesas. Se não houver estimativa, o valor real também conta no total previsto.',
    add: 'Adicionar despesa', close: 'Fechar', save: 'Guardar despesa', saving: 'A guardar…', description: 'Descrição',
    descriptionExample: 'Ex.: aluguer de iluminação do palco', payer: 'Pagador', choosePayer: 'Seleciona um pagador',
    category: 'Categoria', chooseCategory: 'Seleciona uma categoria', date: 'Data da despesa (opcional)',
    invoice: 'Fatura recebida', noInvoice: 'Sem fatura', amountHint: 'Indica pelo menos um valor. Deixa o valor real em branco se ainda não o souberes. Usa ponto ou vírgula decimal, sem separadores de milhares.',
    photo: 'Tirar foto da nota', upload: 'Enviar imagem da nota', shortPhoto: 'Tirar foto', shortUpload: 'Enviar imagem', reading: 'A ler a nota…',
    receiptHelp: 'A foto preenche o formulário. Confere os campos, escolhe o pagador e guarda.',
    model: 'Modelo',
    receiptReady: 'Nota lida. Confere os campos antes de guardar.',
    receiptCurrency: 'Esta nota está em {currency}. Indica o valor em {eventCurrency}.',
    receiptDenied: 'Só um admin pode ler uma nota.',
    receiptUnconfigured: 'A leitura de notas não está configurada. Preenche a despesa manualmente.',
    receiptInvalid: 'Usa uma foto JPEG, PNG ou WebP da nota.',
    receiptUnreadable: 'Não foi possível ler essa nota. Preenche a despesa manualmente.',
    receiptFailed: 'Não foi possível ler a nota. Preenche a despesa manualmente.',
    categoriesTitle: 'Totais por categoria', categoriesEmpty: 'Os totais por categoria aparecem após adicionares uma despesa.',
    records: 'Registo de despesas', edit: 'Editar', editHint: 'Clica duas vezes ou prime Enter num campo para o alterar. Clica na fatura para mudar o estado. Prime Enter para guardar.',
    touchEditHint: 'Toca num campo para o alterar ou na fatura para mudar o estado.', search: 'Pesquisar despesas', searchExample: 'Descrição, pagador, categoria ou data',
    status: 'Estado', allCategories: 'Todas as categorias', allStatuses: 'Todos os estados',
    forecastOnly: 'Apenas previsão', actualRecorded: 'Valor real registado', clear: 'Limpar filtros',
    empty: 'Ainda não há despesas. Usa Adicionar despesa para registar uma previsão ou um custo real.',
    noMatches: 'Nenhuma despesa corresponde aos filtros.', untitled: 'Despesa sem descrição', missingPayer: 'Pagador desconhecido',
    remove: 'Remover', cancel: 'Cancelar', removing: 'A remover…', confirm: 'Remover esta despesa do evento?',
    linked: 'Esta despesa veio de uma tarefa. Ao removê-la, a tarefa volta ao estado «A pagar».',
    noPayers: 'Não há pagadores configurados para este evento. Adiciona uma carteira abaixo.',
    wallets: 'Carteiras',
    walletName: 'Nome da carteira',
    addWallet: 'Adicionar carteira',
    budget: 'Orçamento',
    ticketGoal: 'Meta de bilhetes',
    savePlan: 'Guardar orçamento',
    saved: 'Despesa guardada.', removed: 'Despesa removida.',
    required: 'Indica uma descrição e seleciona uma categoria e um pagador.',
    invalidDate: 'Indica uma data válida.',
    amountRequired: 'Indica um valor previsto, um valor real ou ambos.',
    amountFormat: 'Usa um valor não negativo com até duas casas decimais, sem separadores de milhares.',
    conflict: 'O evento foi alterado entretanto. Revê as despesas atualizadas antes de tentares novamente.',
    failed: 'Não foi possível confirmar a alteração. Atualiza a página e verifica o registo antes de tentares novamente.',
    categories: {
      food: 'Alimentação', art: 'Artes', audiovisual: 'Audiovisual', decor: 'Decoração', lineup: 'Lineup', marketing: 'Marketing',
      operations: 'Operações', transport: 'Transporte', venue: 'Recinto', accommodation: 'Alojamento',
    } satisfies Record<CostCategory, string>,
  },
} as const;

const surface = 'min-w-0 rounded-3xl border border-white/10 bg-ozora-navy/35 p-3 sm:p-5';
const input = 'mt-1 block w-full min-w-0 max-w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2.5 text-base text-ozora-cream [color-scheme:dark] placeholder:text-ozora-cream/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-turquoise max-sm:min-h-11 max-sm:py-2 sm:text-sm';
const muted = 'text-sm text-ozora-cream/65';
const heading = 'font-display text-xl font-bold text-ozora-cream';
const secondary = 'rounded-full border border-white/20 px-3 py-2 text-xs font-bold text-ozora-cream hover:bg-white/10 disabled:opacity-50 max-sm:min-h-11';
const moneyClass = 'font-bold tabular-nums [overflow-wrap:anywhere]';
const emptyFilters = { query: '', category: '', status: '' };
const expenseHash = '#add-expense';
const receiptEdge = 1600;

function activatesEditor(event: MouseEvent<HTMLButtonElement>) {
  return event.detail === 0 || window.matchMedia('(pointer: coarse)').matches ||
    ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch');
}

function useExpenseEditor() {
  const [editing, setEditing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false;
      if (document.activeElement === document.body) trigger.current?.focus({ preventScroll: true });
    }
  }, [editing]);
  function close(restore = false) {
    restoreFocus.current = restore;
    setEditing(false);
  }
  return { editing, trigger, start: () => setEditing(true), close };
}

async function compressReceipt(file: File): Promise<File | undefined> {
  const bitmap = await createImageBitmap(file).catch(() => undefined);
  if (!bitmap) return undefined;
  const scale = Math.min(1, receiptEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    return undefined;
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  return blob ? new File([blob], 'receipt.jpg', { type: 'image/jpeg' }) : undefined;
}

function receiptError(result: Extract<ReceiptReadResult, { ok: false }>): 'receiptDenied' | 'receiptUnconfigured' | 'receiptInvalid' | 'receiptUnreadable' | 'receiptFailed' {
  switch (result.error) {
    case 'denied':
      return 'receiptDenied';
    case 'unconfigured':
      return 'receiptUnconfigured';
    case 'invalidImage':
      return 'receiptInvalid';
    case 'unreadable':
      return 'receiptUnreadable';
    case 'failed':
      return 'receiptFailed';
    default: {
      const unexpected: never = result.error;
      return unexpected;
    }
  }
}
const categoryColors = {
  food: '253 186 116',
  art: '240 171 252',
  audiovisual: '125 211 252',
  decor: '249 168 212',
  lineup: '196 181 253',
  marketing: '252 165 165',
  operations: '203 213 225',
  transport: '94 234 212',
  venue: '253 224 71',
  accommodation: '190 242 100',
} satisfies Record<CostCategory, string>;

function CategoryBadge({ category, label }: { category: CostCategory; label: string }) {
  const color = categoryColors[category];
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 justify-self-start rounded-full border px-2.5 py-1 text-xs font-semibold"
      style={{ color: `rgb(${color})`, backgroundColor: `rgb(${color} / 0.1)`, borderColor: `rgb(${color} / 0.28)` }}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      <span className="min-w-0 break-words">{label}</span>
    </span>
  );
}

function Field({ name, children }: { name: ReactNode; children: ReactNode }) {
  return <label className="block min-w-0 text-sm font-semibold text-ozora-cream/85">{name}{children}</label>;
}

function MoneyPair({ forecast, actual }: { forecast: ReactNode; actual: ReactNode }) {
  return <dl className="grid min-w-0 grid-cols-2 gap-3 text-sm">{forecast}{actual}</dl>;
}

function EditableAmount({
  label, cents, display, tone = 'text-ozora-cream', editLabel, notice, onCommit, savingLabel,
}: {
  label: string;
  cents: number | undefined;
  display: string;
  tone?: string;
  editLabel: string;
  savingLabel: string;
  notice: (result: ExpenseResult) => string;
  onCommit: (raw: string) => Promise<ExpenseResult>;
}) {
  const { editing, trigger, start, close } = useExpenseEditor();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const { active, lock, run } = useMutationLock<'save'>();
  const skip = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  function open() {
    skip.current = false;
    setDraft(cents === undefined ? '' : (cents / 100).toFixed(2));
    setError('');
    start();
  }
  async function commit(raw: string, restore = false) {
    if (lock.current) return;
    const parsed = readExpenseAmount(raw);
    if ('error' in parsed) {
      setError(notice(parsed.error));
      inputRef.current?.focus();
      return;
    }
    if (parsed.cents === cents) {
      close(restore);
      return;
    }
    await run('save', async () => {
      setError('');
      const result = await onCommit(raw);
      if (result === 'saved') close(restore);
      else setError(notice(result));
    });
  }
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ozora-cream/65">{label}</dt>
      {editing ? (
        <dd className="mt-0.5">
          <div className="relative">
            <input
              ref={inputRef}
              autoFocus
              inputMode="decimal"
              aria-label={label}
              aria-invalid={error !== ''}
              readOnly={active !== null}
              value={draft}
              onChange={(event) => { setDraft(event.target.value); setError(''); }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && !lock.current) {
                  skip.current = true;
                  close(true);
                }
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void commit(draft, true);
                }
              }}
              onBlur={() => {
                if (skip.current) {
                  skip.current = false;
                  return;
                }
                if (error) return;
                void commit(draft);
              }}
              className={`${input} mt-0 py-1 pl-2 pr-7 text-right`}
            />
            <span className="pointer-events-none absolute inset-y-0 right-1 flex items-center">
              <PendingIcon pending={active !== null} label={savingLabel}><span className="block size-4" /></PendingIcon>
            </span>
          </div>
          {error ? <p role="alert" className="mt-1 text-xs font-semibold text-ozora-coral">{error}</p> : null}
        </dd>
      ) : (
        <dd className="mt-0.5">
          <button ref={trigger} type="button" aria-label={`${editLabel} ${label}: ${display}`} onClick={(event) => { if (activatesEditor(event)) open(); }} onDoubleClick={open} className={`max-w-full cursor-text rounded text-left underline decoration-dotted decoration-white/30 underline-offset-4 max-sm:min-h-11 ${moneyClass} ${tone}`}>
            {display}
          </button>
        </dd>
      )}
    </div>
  );
}

function EditableValue({
  label, value, display, editLabel, notice, kind = 'text', options = [], className, quiet = false, onCommit, savingLabel,
}: {
  label: string;
  value: string;
  display: ReactNode;
  editLabel: string;
  savingLabel: string;
  notice: (result: ExpenseResult) => string;
  kind?: 'text' | 'date' | 'select';
  options?: readonly { value: string; label: string }[];
  className: string;
  quiet?: boolean;
  onCommit: (raw: string) => Promise<ExpenseResult>;
}) {
  const { editing, trigger, start, close } = useExpenseEditor();
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState('');
  const { active, lock, run } = useMutationLock<'save'>();
  const skip = useRef(false);
  function open() {
    skip.current = false;
    setDraft(value);
    setError('');
    start();
  }
  async function commit(raw: string, restore = false) {
    if (lock.current) return;
    if (raw.trim() === value) {
      close(restore);
      return;
    }
    await run('save', async () => {
      setError('');
      const result = await onCommit(raw);
      if (result === 'saved') close(restore);
      else setError(notice(result));
    });
  }
  if (!editing) {
    return (
      <button ref={trigger} type="button" aria-label={`${editLabel} ${label}: ${typeof display === 'string' ? display : options.find((option) => option.value === value)?.label ?? value}`} onClick={(event) => { if (activatesEditor(event)) open(); }} onDoubleClick={open} className={`min-w-0 max-w-full cursor-text rounded text-left [overflow-wrap:anywhere] max-sm:min-h-11 ${quiet ? '' : 'underline decoration-dotted decoration-white/30 underline-offset-4'} ${className}`}>
        {display}
      </button>
    );
  }
  const keys = {
    onKeyDown: (event: KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (event.key === 'Escape' && !lock.current) {
        skip.current = true;
        close(true);
      }
      if (event.key === 'Enter' && (kind !== 'select' || error !== '')) {
        event.preventDefault();
        void commit(draft, true);
      }
    },
    onBlur: () => {
      if (lock.current) return;
      if (skip.current || kind === 'select') {
        skip.current = false;
        if (kind === 'select' && !error) close();
        return;
      }
      if (!error) void commit(draft);
    },
  };
  return (
    <span className="inline-grid min-w-0 max-w-full max-sm:w-full">
      <span className="flex min-w-0 items-center gap-1">
        {kind === 'select' ? (
          <NativeSelect autoFocus aria-label={label} aria-invalid={error !== ''} value={draft} disabled={active !== null} onChange={(event) => { setDraft(event.target.value); void commit(event.target.value, true); }} {...keys} className={`${input} mt-0 px-2 py-1`}>
            {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </NativeSelect>
        ) : (
          <input autoFocus aria-label={label} aria-invalid={error !== ''} readOnly={active !== null} type={kind === 'date' ? 'date' : 'text'} value={draft} onChange={(event) => { setDraft(event.target.value); setError(''); }} {...keys} className={`${input} mt-0 px-2 py-1 ${kind === 'date' ? 'appearance-none' : ''}`} />
        )}
        <PendingIcon pending={active !== null} label={savingLabel}><span className="block size-4" /></PendingIcon>
      </span>
      {error ? <span role="alert" className="mt-1 text-xs font-semibold text-ozora-coral">{error}</span> : null}
    </span>
  );
}

export function CostsPanel({ production, walletAccounts = {} }: { production: Production; walletAccounts?: Readonly<Record<string, string>> }) {
  const { language } = useLanguage();
  const text = copy[language];
  const [filters, setFilters] = useState(emptyFilters);
  const [confirmId, setConfirmId] = useState<string>();
  const { active: expenseAction, lock: expenseLock, run: runExpense } = useMutationLock<'photo' | 'upload' | 'save'>();
  const { active: ledgerAction, run: runLedger } = useMutationLock<`invoice:${string}` | `remove:${string}`>();
  const saving = expenseAction === 'save';
  const reading = expenseAction === 'photo' || expenseAction === 'upload';
  const [addNotice, setAddNotice] = useState<ExpenseResult>();
  const [receiptNotice, setReceiptNotice] = useState<ReturnType<typeof receiptError> | 'receiptReady' | 'receiptCurrency'>();
  const [receiptCurrency, setReceiptCurrency] = useState<string>();
  const [ledgerNotice, setLedgerNotice] = useState<ExpenseResult>();
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogTitle = useRef<HTMLHeadingElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const descriptionInput = useRef<HTMLInputElement>(null);
  const categoryInput = useRef<HTMLSelectElement>(null);
  const actualInput = useRef<HTMLInputElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  const invoiceInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const { rows, payerNames, forecast, actual, categories } = expenseLedger(production);
  const visible = rows.filter((line) => expenseMatches(line, filters, [payerNames.get(line.walletId) ?? '', text.categories[expenseCategory(line)]]));
  const difference = actual - forecast;
  const money = new Intl.NumberFormat(language === 'pt' ? 'pt-PT' : production.currency === 'GBP' ? 'en-GB' : 'en-IE', {
    style: 'currency', currency: production.currency,
  });
  const formatted = (cents: number | undefined) => cents === undefined ? '—' : money.format(cents / 100);
  const date = new Intl.DateTimeFormat(language === 'pt' ? 'pt-PT' : 'en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
  const formattedDate = (raw: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw || '—';
    const parsed = new Date(`${raw}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? raw : date.format(parsed);
  };
  const filtered = filters.query.trim() !== '' || filters.category !== '' || filters.status !== '';
  const linkedCosts = new Set(production.tasks.flatMap((task) => task.lineId ? [task.lineId] : []));

  useEffect(() => {
    function openFromHash() {
      if (window.location.hash === expenseHash && dialog.current && !dialog.current.open) {
        dialog.current.showModal();
        if (window.matchMedia('(pointer: coarse)').matches) dialogTitle.current?.focus();
        else descriptionInput.current?.focus();
      }
    }
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, []);

  function closeDialog() {
    dialog.current?.close();
    setReceiptNotice(undefined);
    setReceiptCurrency(undefined);
    if (window.location.hash === expenseHash) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    }
    addButton.current?.focus({ preventScroll: true });
  }

  function applyReceipt(suggestion: ReceiptSuggestion) {
    if (suggestion.description && descriptionInput.current) descriptionInput.current.value = suggestion.description;
    if (suggestion.category && categoryInput.current) categoryInput.current.value = suggestion.category;
    if (suggestion.actual && actualInput.current) actualInput.current.value = suggestion.actual;
    if (suggestion.date && dateInput.current) dateInput.current.value = suggestion.date;
    if (invoiceInput.current) invoiceInput.current.checked = suggestion.hasInvoice || invoiceInput.current.checked;
    setReceiptCurrency(suggestion.currencyMismatch ? suggestion.currency : undefined);
    setReceiptNotice(suggestion.currencyMismatch ? 'receiptCurrency' : 'receiptReady');
  }

  function readReceipt(source: 'photo' | 'upload', file: File | undefined) {
    if (!file) return;
    return runExpense(source, async () => {
      setReceiptNotice(undefined);
      setReceiptCurrency(undefined);
      try {
        const compressed = await compressReceipt(file);
        if (!compressed) {
          setReceiptNotice('receiptInvalid');
          return;
        }
        const data = new FormData();
        data.set('receipt', compressed);
        const result = await readReceiptAction(production.currency, data);
        if (result.ok) applyReceipt(result.suggestion);
        else setReceiptNotice(receiptError(result));
      } catch {
        setReceiptNotice('receiptFailed');
      }
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (expenseLock.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = readExpense(data);
    setAddNotice(parsed.error);
    if (parsed.error) return;
    void runExpense('save', async () => {
      try {
        const result = await saveExpense(production.id, production.version, data);
        if (result === 'saved') {
          form.reset();
          setFilters(emptyFilters);
          closeDialog();
        }
        setAddNotice(result);
      } catch {
        setAddNotice('failed');
      }
    });
  }

  async function changeAmount(lineId: string, amountField: 'forecast' | 'actual', raw: string, sibling: number | undefined): Promise<ExpenseResult> {
    const parsed = readExpenseAmount(raw);
    if ('error' in parsed) return parsed.error;
    if (parsed.cents === undefined && sibling === undefined) return 'amountRequired';
    try {
      return await updateExpenseAmount(production.id, production.version, lineId, amountField, raw);
    } catch {
      return 'failed';
    }
  }

  async function changeDetail(lineId: string, field: 'description' | 'category' | 'walletId' | 'at' | 'hasInvoice', value: string): Promise<ExpenseResult> {
    try {
      return await updateExpenseDetail(production.id, production.version, lineId, field, value);
    } catch {
      return 'failed';
    }
  }

  function changeInvoice(lineId: string, hasInvoice: boolean) {
    return runLedger(`invoice:${lineId}`, async () => {
      setLedgerNotice(undefined);
      setLedgerNotice(await changeDetail(lineId, 'hasInvoice', hasInvoice ? 'false' : 'true'));
    });
  }

  function remove(lineId: string) {
    return runLedger(`remove:${lineId}`, async () => {
      setLedgerNotice(undefined);
      try {
        const result = await removeExpense(production.id, production.version, lineId);
        if (result === 'removed' || result === 'conflict') setConfirmId(undefined);
        setLedgerNotice(result);
      } catch {
        setLedgerNotice('failed');
      }
    });
  }

  return (
    <div className="min-w-0 space-y-4 sm:mt-8 sm:space-y-6">
      <header className="rounded-[2rem] border border-white/10 bg-[linear-gradient(135deg,rgba(17,94,89,0.22),rgba(4,12,24,0.72)_58%)] p-3 shadow-[0_24px_70px_rgba(0,0,0,0.18)] sm:p-5 md:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise">{text.eyebrow}</p>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-tight text-ozora-cream md:text-3xl">{text.title}</h2>
            <p className={`mt-1 ${muted}`}>{text.intro}</p>
          </div>
          <button ref={addButton} type="button" aria-haspopup="dialog" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink hover:brightness-110 max-sm:w-full" onClick={() => {
            setAddNotice(undefined);
            setReceiptNotice(undefined);
            setReceiptCurrency(undefined);
            dialog.current?.showModal();
            if (window.matchMedia('(pointer: coarse)').matches) dialogTitle.current?.focus();
            else descriptionInput.current?.focus();
          }}>
            <Plus size={16} aria-hidden="true" />{text.add}
          </button>
        </div>
        <dl className="mt-5 grid gap-2 sm:grid-cols-3">
          {[
            { label: text.forecast, value: formatted(forecast), tone: 'text-ozora-cream' },
            { label: text.actual, value: formatted(actual), tone: 'text-ozora-turquoise' },
            { label: text.difference, value: `${difference > 0 ? '+' : ''}${formatted(difference)}`, tone: difference > 0 ? 'text-ozora-coral' : 'text-ozora-cream' },
          ].map(({ label, value, tone }) => (
            <div key={label} className="min-w-0 items-baseline justify-between gap-2 rounded-2xl border border-white/10 bg-black/20 p-3 max-sm:flex sm:p-3.5">
              <dt className="text-xs font-bold uppercase tracking-wider text-ozora-cream/65">{label}</dt>
              <dd className={`min-w-0 font-display text-xl max-sm:text-right sm:mt-1 sm:text-2xl ${moneyClass} ${tone}`}>{value}</dd>
            </div>
          ))}
        </dl>
        <p className={`mt-3 ${muted}`}>{text.totalsHint}</p>
        <ProductionMutationForm className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <input type="hidden" name="intent" value="header" />
          <input type="hidden" name="id" value={production.id} />
          <input type="hidden" name="version" value={String(production.version)} />
          <input type="hidden" name="section" value="costs" />
          <input type="hidden" name="returnTo" value={production.partyId ? `/admin/events/${production.partyId}` : `/production/${production.id}`} />
          <input type="hidden" name="title" value={production.title} />
          <input type="hidden" name="dateStart" value={production.dateStart.slice(0, 10)} />
          <input type="hidden" name="city" value={production.city} />
          <input type="hidden" name="venueName" value={production.venueName} />
          <input type="hidden" name="brand" value={production.brand} />
          <input type="hidden" name="status" value={production.status} />
          <input type="hidden" name="currency" value={production.currency} />
          <input type="hidden" name="mark" value={production.mark} />
          <input type="hidden" name="note" value={production.note} />
          <Field name={text.budget}>
            <input name="budget" inputMode="decimal" defaultValue={(production.budgetCents / 100).toFixed(2)} className={input} />
          </Field>
          <Field name={text.ticketGoal}>
            <input name="ticketGoal" inputMode="numeric" defaultValue={String(production.ticketGoal)} className={input} />
          </Field>
          <MutationSubmit className="inline-flex min-h-11 items-center justify-center rounded-full bg-ozora-yellow px-4 text-sm font-bold text-ozora-ink">{text.savePlan}</MutationSubmit>
        </ProductionMutationForm>
        <div className="mt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-ozora-cream/65">{text.wallets}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {production.wallets.map((wallet) => (
              <li key={wallet.id} className="min-w-0 max-w-full rounded-full border border-white/15 px-3 py-1 text-sm text-ozora-cream [overflow-wrap:anywhere]">
                {wallet.name}{walletAccounts[wallet.id] ? ` · ${walletAccounts[wallet.id]}` : ''}
              </li>
            ))}
          </ul>
          <ProductionMutationForm className="mt-3 grid gap-2 sm:flex sm:flex-wrap">
            <input type="hidden" name="intent" value="add-wallet" />
            <input type="hidden" name="id" value={production.id} />
            <input type="hidden" name="version" value={String(production.version)} />
            <input type="hidden" name="section" value="costs" />
            <input type="hidden" name="returnTo" value={production.partyId ? `/admin/events/${production.partyId}` : `/production/${production.id}`} />
            <input name="name" required placeholder={text.walletName} aria-label={text.walletName} className={`${input} mt-0 sm:max-w-xs`} />
            <MutationSubmit className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-4 text-sm font-bold text-ozora-cream hover:bg-white/10">{text.addWallet}</MutationSubmit>
          </ProductionMutationForm>
        </div>
      </header>

      <p role="status" className={addNotice === 'saved' ? 'rounded-xl border border-ozora-turquoise/25 bg-ozora-turquoise/10 px-4 py-3 text-sm font-semibold text-ozora-turquoise' : 'sr-only'}>
        {addNotice === 'saved' ? text.saved : ''}
      </p>

        <dialog ref={dialog} id="add-expense" aria-labelledby="add-expense-title" onCancel={(event) => {
          event.preventDefault();
          if (!expenseLock.current) closeDialog();
        }} className="fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl overflow-y-auto overscroll-contain rounded-3xl border border-white/15 bg-ozora-navy p-3 text-ozora-cream shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm max-sm:scroll-pb-20 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 id="add-expense-title" ref={dialogTitle} tabIndex={-1} className={heading}>{text.add}</h3>
            <button type="button" disabled={expenseAction !== null} aria-label={text.close} onClick={closeDialog} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 hover:bg-white/10 disabled:opacity-50">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {!production.wallets.length ? <p className={`mt-2 ${muted}`}>{text.noPayers}</p> : null}
          <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className={muted}>{text.receiptHelp}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ozora-cream/50">{text.model} {aiModelLabel}</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <button type="button" disabled={expenseAction !== null || !production.wallets.length} onClick={() => photoInput.current?.click()} className={`${secondary} inline-flex min-h-11 items-center justify-center gap-2 max-sm:px-2 sm:px-4`}>
                <PendingIcon pending={expenseAction === 'photo'} label={text.reading}><Camera size={16} aria-hidden="true" /></PendingIcon>
                <span className="sm:hidden">{text.shortPhoto}</span><span className="hidden sm:inline">{text.photo}</span>
              </button>
              <button type="button" disabled={expenseAction !== null || !production.wallets.length} onClick={() => uploadInput.current?.click()} className={`${secondary} inline-flex min-h-11 items-center justify-center gap-2 max-sm:px-2 sm:px-4`}>
                <PendingIcon pending={expenseAction === 'upload'} label={text.reading}><ImageUp size={16} aria-hidden="true" /></PendingIcon>
                <span className="sm:hidden">{text.shortUpload}</span><span className="hidden sm:inline">{text.upload}</span>
              </button>
            </div>
            <input ref={photoInput} type="file" accept="image/*" capture="environment" hidden onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              void readReceipt('photo', file);
            }} />
            <input ref={uploadInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              void readReceipt('upload', file);
            }} />
            {receiptNotice ? (
              <p role={receiptNotice === 'receiptReady' ? 'status' : 'alert'} className={`mt-3 text-sm font-semibold ${receiptNotice === 'receiptReady' ? 'text-ozora-turquoise' : 'text-ozora-coral'}`}>
                {receiptNotice === 'receiptCurrency'
                  ? text.receiptCurrency.replaceAll('{currency}', receiptCurrency ?? '').replaceAll('{eventCurrency}', production.currency)
                  : text[receiptNotice]}
              </p>
            ) : null}
          </div>
          <form method="post" onSubmit={submit} className="mt-4">
            <fieldset disabled={expenseAction !== null || !production.wallets.length} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <div className="min-w-0 sm:col-span-2">
                <Field name={text.description}><input ref={descriptionInput} name="description" placeholder={text.descriptionExample} required className={input} /></Field>
              </div>
              <Field name={text.category}>
                <NativeSelect ref={categoryInput} name="category" required defaultValue="" className={input}>
                  <option value="" disabled>{text.chooseCategory}</option>
                  {costCategories.map((category) => <option key={category} value={category}>{text.categories[category]}</option>)}
                </NativeSelect>
              </Field>
              <Field name={text.payer}>
                <NativeSelect name="walletId" required defaultValue={production.wallets.length === 1 ? production.wallets[0].id : ''} className={input}>
                  <option value="" disabled>{text.choosePayer}</option>
                  {production.wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
                </NativeSelect>
              </Field>
              <div className="grid min-w-0 gap-3 sm:col-span-2 sm:grid-cols-2">
                <Field name={`${text.forecast} (${production.currency})`}>
                  <input name="forecast" inputMode="decimal" aria-describedby="expense-amount-hint" className={input} />
                </Field>
                <Field name={`${text.actual} (${production.currency})`}>
                  <input ref={actualInput} name="actual" inputMode="decimal" aria-describedby="expense-amount-hint" className={input} />
                </Field>
                <p id="expense-amount-hint" className={`${muted} sm:col-span-2`}>{text.amountHint}</p>
              </div>
              <Field name={text.date}><input ref={dateInput} name="at" type="date" className={`${input} appearance-none`} /></Field>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 self-end py-2.5 text-sm font-semibold text-ozora-cream/85">
                <input ref={invoiceInput} type="checkbox" name="hasInvoice" className="h-4 w-4 accent-ozora-turquoise" />{text.invoice}
              </label>
            </fieldset>
            {addNotice && addNotice !== 'saved' ? (
              <p role="alert" className="mt-3 text-sm font-semibold text-ozora-coral">{text[addNotice]}</p>
            ) : null}
            <footer className="tn-form-actions tn-form-actions--dialog mt-4 grid grid-cols-2 gap-2 max-sm:sticky max-sm:bottom-0 max-sm:-mx-3 max-sm:-mb-3 max-sm:border-t max-sm:border-white/10 max-sm:bg-ozora-navy max-sm:p-3 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
              <button type="button" disabled={expenseAction !== null} onClick={closeDialog} className={`${secondary} min-h-11 px-4`}>{text.close}</button>
              <button type="submit" disabled={saving || reading || !production.wallets.length} className="min-h-11 rounded-full bg-ozora-yellow px-5 py-2.5 text-sm font-bold text-ozora-ink disabled:opacity-50">
                <PendingLabel pending={saving} label={text.saving}>{text.save}</PendingLabel>
              </button>
            </footer>
          </form>
        </dialog>

      <section className={surface} aria-labelledby="expense-categories-title">
        <h3 id="expense-categories-title" className={heading}>{text.categoriesTitle}</h3>
        {categories.length ? (
          <div className="mt-3 sm:overflow-x-auto">
            <table role="table" className="w-full border-collapse text-sm max-sm:block">
              <thead role="rowgroup" className="border-b border-white/15 text-xs font-bold uppercase tracking-wide text-ozora-cream/65 max-sm:sr-only">
                <tr role="row">
                  <th scope="col" role="columnheader" className="py-2 text-left">{text.category}</th>
                  <th scope="col" role="columnheader" className="py-2 pl-4 text-right">{text.forecast}</th>
                  <th scope="col" role="columnheader" className="py-2 pl-4 text-right">{text.actual}</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y divide-white/10 max-sm:block">
                {categories.map((row) => (
                  <tr key={row.category} role="row" className="max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-1 max-sm:py-2">
                    <th scope="row" role="rowheader" className="text-left max-sm:col-span-2 sm:py-2.5"><CategoryBadge category={row.category} label={text.categories[row.category]} /></th>
                    <td role="cell" className={`${moneyClass} min-w-0 text-ozora-cream sm:whitespace-nowrap sm:py-2.5 sm:pl-4 sm:text-right`}>
                      <span aria-hidden="true" className="block text-xs font-normal text-ozora-cream/65 sm:hidden">{text.forecast}</span>
                      {formatted(row.forecast)}
                    </td>
                    <td role="cell" className={`${moneyClass} min-w-0 text-ozora-turquoise sm:whitespace-nowrap sm:py-2.5 sm:pl-4 sm:text-right`}>
                      <span aria-hidden="true" className="block text-xs font-normal text-ozora-cream/65 sm:hidden">{text.actual}</span>
                      {formatted(row.actual)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className={`mt-3 ${muted}`}>{text.categoriesEmpty}</p>}
      </section>

      <section className={surface} aria-labelledby="expense-records-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 id="expense-records-title" className={heading}>{text.records}</h3>
            {rows.length ? (
              <p className={`mt-1 ${muted}`}>
                <span className="hidden [@media(pointer:fine)]:inline">{text.editHint}</span>
                <span className="[@media(pointer:fine)]:hidden">{text.touchEditHint}</span>
              </p>
            ) : null}
          </div>
          {rows.length ? <p role="status" className={muted}>{visible.length} / {rows.length}</p> : null}
        </div>
        {!rows.length ? (
          <p className={`mt-4 flex items-center gap-2 rounded-2xl border border-dashed border-white/15 p-4 ${muted}`}>
            <ReceiptText size={18} className="shrink-0" aria-hidden="true" />{text.empty}
          </p>
        ) : (
          <div className="mt-4 grid items-end gap-2 sm:grid-cols-2 sm:gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="sm:max-md:col-span-2">
              <Field name={text.search}>
                <span className="relative block">
                  <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ozora-cream/50" />
                  <input type="search" value={filters.query} onChange={(event) => setFilters({ ...filters, query: event.target.value })} placeholder={text.searchExample} className={`${input} pl-9`} />
                </span>
              </Field>
            </div>
            <Field name={text.category}>
              <NativeSelect value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })} className={input}>
                <option value="">{text.allCategories}</option>
                {costCategories.map((category) => <option key={category} value={category}>{text.categories[category]}</option>)}
              </NativeSelect>
            </Field>
            <Field name={text.status}>
              <NativeSelect value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })} className={input}>
                <option value="">{text.allStatuses}</option>
                <option value="forecast">{text.forecastOnly}</option>
                <option value="actual">{text.actualRecorded}</option>
              </NativeSelect>
            </Field>
            {filtered ? <button type="button" className={`${secondary} sm:justify-self-start sm:max-md:col-span-2`} onClick={() => setFilters(emptyFilters)}>{text.clear}</button> : null}
          </div>
        )}
        {ledgerNotice ? (
          <p role={ledgerNotice === 'removed' || ledgerNotice === 'saved' ? 'status' : 'alert'} className={`mt-3 text-sm font-semibold ${ledgerNotice === 'removed' || ledgerNotice === 'saved' ? 'text-ozora-turquoise' : 'text-ozora-coral'}`}>
            {text[ledgerNotice]}
          </p>
        ) : null}
        {rows.length && !visible.length ? <p className={`mt-4 rounded-2xl border border-dashed border-white/15 p-4 ${muted}`}>{text.noMatches}</p> : null}
        {visible.length ? (
          <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10 bg-black/15">
            {visible.map((line) => {
              const isActual = line.actualCents !== undefined;
              const category = expenseCategory(line);
              const description = line.description.trim() || text.untitled;
              const confirm = line.id === confirmId;
              return (
                <li key={line.id} className="grid min-w-0 items-start gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
                  <div className="min-w-0">
                    <EditableValue label={text.description} value={line.description} display={description} editLabel={text.edit} savingLabel={text.saving} notice={(result) => text[result]} onCommit={(raw) => changeDetail(line.id, 'description', raw)} className="font-bold text-ozora-cream" />
                    <div className={`mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1 ${muted}`}>
                      <EditableValue label={text.payer} value={line.walletId} display={payerNames.get(line.walletId) || text.missingPayer} editLabel={text.edit} savingLabel={text.saving} notice={(result) => text[result]} kind="select" options={production.wallets.map((wallet) => ({ value: wallet.id, label: wallet.name }))} onCommit={(raw) => changeDetail(line.id, 'walletId', raw)} className={muted} />
                      <span aria-hidden="true">·</span>
                      <EditableValue label={text.date} value={/^\d{4}-\d{2}-\d{2}$/.test(line.at) ? line.at : ''} display={formattedDate(line.at)} editLabel={text.edit} savingLabel={text.saving} notice={(result) => text[result]} kind="date" onCommit={(raw) => changeDetail(line.id, 'at', raw)} className={muted} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold sm:mt-2">
                      <EditableValue label={text.category} value={category} display={<CategoryBadge category={category} label={text.categories[category]} />} editLabel={text.edit} savingLabel={text.saving} notice={(result) => text[result]} kind="select" quiet options={costCategories.map((item) => ({ value: item, label: text.categories[item] }))} onCommit={(raw) => changeDetail(line.id, 'category', raw)} className="border-0 bg-transparent p-0" />
                      <span className={`rounded-full px-2.5 py-1 ${isActual ? 'bg-ozora-turquoise/15 text-ozora-turquoise' : 'bg-ozora-yellow/15 text-ozora-yellow'}`}>
                        {isActual ? text.actualRecorded : text.forecastOnly}
                      </span>
                      <button type="button" disabled={ledgerAction !== null} aria-pressed={line.hasInvoice === true} onClick={() => void changeInvoice(line.id, line.hasInvoice === true)} className="rounded-full bg-white/5 px-2.5 py-1 text-ozora-cream/70 hover:bg-white/10 disabled:opacity-50 max-sm:min-h-11">
                        <PendingLabel pending={ledgerAction === `invoice:${line.id}`} label={text.saving}>{line.hasInvoice ? text.invoice : text.noInvoice}</PendingLabel>
                      </button>
                    </div>
                  </div>
                  <MoneyPair
                    forecast={<EditableAmount label={text.forecast} cents={line.forecastCents} display={formatted(line.forecastCents)} editLabel={text.edit} savingLabel={text.saving} notice={(result) => text[result]} onCommit={(raw) => changeAmount(line.id, 'forecast', raw, line.actualCents)} />}
                    actual={<EditableAmount label={text.actual} cents={line.actualCents} display={formatted(line.actualCents)} tone={isActual ? 'text-ozora-turquoise' : 'text-ozora-cream/65'} editLabel={text.edit} savingLabel={text.saving} notice={(result) => text[result]} onCommit={(raw) => changeAmount(line.id, 'actual', raw, line.forecastCents)} />}
                  />
                  {!confirm ? (
                    <button type="button" aria-label={`${text.remove}: ${description}`} disabled={ledgerAction !== null} className={`${secondary} justify-self-start`} onClick={() => { setConfirmId(line.id); setLedgerNotice(undefined); }}>
                      {text.remove}
                    </button>
                  ) : (
                    <div className="min-w-0 rounded-xl border border-ozora-coral/30 p-3 lg:col-span-3">
                      <p role="status" className="text-sm text-ozora-cream">{text.confirm} {linkedCosts.has(line.id) ? text.linked : ''}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        <button type="button" disabled={ledgerAction !== null} className={`${secondary} text-ozora-coral`} onClick={() => void remove(line.id)}><PendingLabel pending={ledgerAction === `remove:${line.id}`} label={text.removing}>{text.remove}</PendingLabel></button>
                        <button type="button" disabled={ledgerAction === `remove:${line.id}`} className={secondary} onClick={() => setConfirmId(undefined)}>{text.cancel}</button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

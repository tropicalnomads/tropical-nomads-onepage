'use client';

import { costCategories, formatMoney, taskStatuses, type Production } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { ProductionMutationForm } from './AdminMutationForm';
import { disclosure, operationField as field, heading, labelClass, muted, OperationFields, OperationNotice, OperationSubmit, surface } from './OperationsFields';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { AdminLink } from './AdminLink';

const copy = {
  en: {
    title: 'Production tasks', intro: 'Track responsibilities, deadlines and expenses recorded from tasks.',
    empty: 'No tasks yet.', task: 'Task title', add: 'Add task', edit: 'Edit task', save: 'Save task',
    status: 'Status', owner: 'Owner / wallet', pick: 'Select a wallet', missing: 'Unknown wallet',
    due: 'Due date', noDate: 'No due date', notes: 'Notes', expense: 'Linked expense', noExpense: 'Not linked',
    missingExpense: 'Expense not found', viewExpenses: 'Open Costs', category: 'Category', amount: 'Amount paid',
    pay: 'Record as expense', paymentHelp: 'Creates one expense using the task’s owner wallet and marks the task done.',
    noWallets: 'Add a wallet in Costs before creating tasks.',
    statuses: { open: 'Open', doing: 'In progress', to_pay: 'To pay', done: 'Done' },
    categories: { food: 'Food', art: 'Art', audiovisual: 'Audiovisual', decor: 'Decor', lineup: 'Lineup', marketing: 'Marketing', operations: 'Operations', transport: 'Transport', venue: 'Venue', accommodation: 'Accommodation' },
  },
  pt: {
    title: 'Tarefas de produção', intro: 'Acompanha responsáveis, prazos e despesas lançadas a partir de tarefas.',
    empty: 'Ainda não há tarefas.', task: 'Título da tarefa', add: 'Adicionar tarefa', edit: 'Editar tarefa', save: 'Guardar tarefa',
    status: 'Estado', owner: 'Responsável / carteira', pick: 'Escolher carteira', missing: 'Carteira desconhecida',
    due: 'Prazo', noDate: 'Sem prazo', notes: 'Notas', expense: 'Despesa associada', noExpense: 'Sem despesa',
    missingExpense: 'Despesa não encontrada', viewExpenses: 'Abrir Custos', category: 'Categoria', amount: 'Valor pago',
    pay: 'Lançar como despesa', paymentHelp: 'Cria uma despesa na carteira da tarefa e marca a tarefa como concluída.',
    noWallets: 'Adiciona uma carteira em Custos antes de criar tarefas.',
    statuses: { open: 'Aberta', doing: 'Em curso', to_pay: 'A pagar', done: 'Concluída' },
    categories: { food: 'Alimentação', art: 'Artes', audiovisual: 'Audiovisual', decor: 'Decoração', lineup: 'Lineup', marketing: 'Marketing', operations: 'Operações', transport: 'Transporte', venue: 'Local', accommodation: 'Alojamento' },
  },
} as const;

const statusClass = {
  open: 'bg-white/10 text-ozora-cream',
  doing: 'bg-ozora-turquoise/10 text-ozora-turquoise',
  to_pay: 'bg-ozora-yellow/10 text-ozora-yellow',
  done: 'bg-white/5 text-ozora-cream/75',
};

type Task = Production['tasks'][number];

function isoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : undefined;
}

function TaskFields({ task, wallets }: { task?: Task; wallets: Production['wallets'] }) {
  const { language } = useLanguage();
  const t = copy[language];
  const owner = task?.ownerWalletId ?? '';
  const due = task?.dueOn ?? '';
  return (
    <>
      <label className={`${labelClass} sm:col-span-2`}>{t.task}<input name="title" defaultValue={task?.title} required className={field} /></label>
      <label className={labelClass}>{t.owner}
        <NativeSelect name="ownerWalletId" defaultValue={owner || (wallets.length === 1 ? wallets[0]?.id : '')} required className={field}>
          <option value="" disabled>{t.pick}</option>
          {owner && !wallets.some((wallet) => wallet.id === owner) ? <option value={owner}>{t.missing} ({owner})</option> : null}
          {wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
        </NativeSelect>
      </label>
      <label className={labelClass}>{t.status}
        <NativeSelect name="status" defaultValue={task?.status ?? 'open'} className={field}>
          {taskStatuses.map((status) => <option key={status} value={status}>{t.statuses[status]}</option>)}
        </NativeSelect>
      </label>
      <label className={labelClass}>{t.due}<input name="dueOn" type={due && !isoDate(due) ? 'text' : 'date'} defaultValue={due} className={field} /></label>
      <label className={`${labelClass} sm:col-span-2`}>{t.notes}<textarea name="notes" defaultValue={task?.notes} rows={2} className={field} /></label>
    </>
  );
}

export function TasksPanel({ production, returnTo, notice }: { production: Production; returnTo: string; notice?: string | undefined }) {
  const { language } = useLanguage();
  const t = copy[language];
  const wallets = new Map(production.wallets.map((wallet) => [wallet.id, wallet.name]));
  const expenses = new Map(production.lines.filter((line) => line.kind === 'outflow').map((line) => [line.id, line]));
  const dateFormat = new Intl.DateTimeFormat(language === 'pt' ? 'pt-PT' : 'en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
  const costsHref = `${returnTo}?part=costs#expense-records-title`;
  return (
    <div className="min-w-0 space-y-4 max-md:space-y-3">
      <header className={surface}>
        <h2 className={heading}>{t.title}</h2>
        <p className={`mt-1 ${muted}`}>{t.intro}</p>
        <ul className="mt-3 flex flex-wrap gap-2 text-xs max-md:grid max-md:grid-cols-2 max-md:gap-1.5">
          {taskStatuses.map((status) => (
            <li key={status} className={`rounded-full px-3 py-1 font-semibold max-md:rounded-lg max-md:px-2 ${statusClass[status]}`}>
              {t.statuses[status]} · {production.tasks.filter((task) => task.status === status).length}
            </li>
          ))}
        </ul>
        {production.tasks.length > 0 && production.wallets.length > 0 ? (
          <a href="#add-event-task" className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-ozora-turquoise/35 px-3 text-center text-sm font-bold text-ozora-turquoise hover:bg-ozora-turquoise/10 md:hidden">
            {t.add}
          </a>
        ) : null}
      </header>
      <OperationNotice notice={notice} />
      {production.tasks.length ? <ul className="grid gap-3">
        {production.tasks.map((task) => {
          const owner = wallets.get(task.ownerWalletId);
          const expense = task.lineId === undefined ? undefined : expenses.get(task.lineId);
          const due = task.dueOn ? isoDate(task.dueOn) : undefined;
          return (
            <li key={`${task.id}:${production.version}`} className={surface}>
              <h3 className="break-words font-bold text-ozora-cream">{task.title}</h3>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm text-ozora-cream md:grid-cols-4 max-md:gap-x-2 max-md:gap-y-2 max-md:[&_dt]:text-xs">
                <div><dt className={muted}>{t.status}</dt><dd className={`mt-1 w-fit rounded-full px-2 py-0.5 text-xs font-bold ${statusClass[task.status]}`}>{t.statuses[task.status]}</dd></div>
                <div className="min-w-0 break-words"><dt className={muted}>{t.owner}</dt><dd className="mt-1">{owner ?? (task.ownerWalletId ? `${t.missing} (${task.ownerWalletId})` : t.missing)}</dd></div>
                <div className="min-w-0 break-words"><dt className={muted}>{t.due}</dt><dd className="mt-1">{due ? <time dateTime={task.dueOn}>{dateFormat.format(due)}</time> : (task.dueOn || t.noDate)}</dd></div>
                <div className="min-w-0 break-words"><dt className={muted}>{t.expense}</dt><dd className="mt-1">
                  {expense ? <>{expense.description || expense.id}{expense.actualCents === undefined ? '' : ` · ${formatMoney(expense.actualCents, production.currency)}`}<br /><AdminLink className="text-ozora-turquoise underline max-md:inline-flex max-md:min-h-11 max-md:items-center" href={costsHref}>{t.viewExpenses}</AdminLink></> : task.lineId !== undefined ? `${t.missingExpense} (${task.lineId})` : t.noExpense}
                </dd></div>
              </dl>
              {task.notes ? <p className={`mt-3 whitespace-pre-wrap break-words ${muted}`}>{task.notes}</p> : null}
              <details className="mt-4 max-md:mt-3">
                <summary className={`${disclosure} max-md:w-full`}>{t.edit}</summary>
                <ProductionMutationForm className="mt-3 grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                  <OperationFields production={production} section="tasks" intent="set-task" returnTo={returnTo} />
                  <input type="hidden" name="taskId" value={task.id} />
                  <TaskFields task={task} wallets={production.wallets} />
                  <footer className="tn-form-actions col-span-full flex justify-end"><OperationSubmit compactMobile>{t.save}</OperationSubmit></footer>
                </ProductionMutationForm>
              </details>
              {task.status === 'to_pay' && task.lineId === undefined && owner !== undefined ? (
                <details className="mt-3 max-md:mt-2">
                  <summary className={`${disclosure} max-md:w-full`}>{t.pay}</summary>
                  <ProductionMutationForm className="mt-3 grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                    <OperationFields production={production} section="tasks" intent="launch-task" returnTo={returnTo} />
                    <input type="hidden" name="taskId" value={task.id} />
                    <p className={`${muted} sm:col-span-2`}>{t.paymentHelp}</p>
                    <label className={labelClass}>{t.category}
                      <NativeSelect name="category" defaultValue="operations" className={field}>
                        {costCategories.map((category) => <option key={category} value={category}>{t.categories[category]}</option>)}
                      </NativeSelect>
                    </label>
                    <label className={labelClass}>{t.amount} ({production.currency})<input name="actual" inputMode="decimal" required className={field} /></label>
                    <footer className="tn-form-actions col-span-full flex justify-end"><OperationSubmit compactMobile>{t.pay}</OperationSubmit></footer>
                  </ProductionMutationForm>
                </details>
              ) : null}
            </li>
          );
        })}
      </ul> : <p className={`${surface} ${muted}`}>{t.empty}</p>}
      <section id="add-event-task" aria-labelledby="add-event-task-title" className={surface}>
        <h3 id="add-event-task-title" className={heading}>{t.add}</h3>
        {production.wallets.length ? (
          <ProductionMutationForm className="mt-3 grid gap-3 sm:grid-cols-2">
            <OperationFields production={production} section="tasks" intent="add-task" returnTo={returnTo} />
            <TaskFields wallets={production.wallets} />
            <footer className="tn-form-actions col-span-full flex justify-end"><OperationSubmit compactMobile>{t.add}</OperationSubmit></footer>
          </ProductionMutationForm>
        ) : <p className={`mt-2 ${muted}`}>{t.noWallets}</p>}
      </section>
    </div>
  );
}

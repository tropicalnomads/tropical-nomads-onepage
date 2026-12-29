'use client';

import { unstable_rethrow, useRouter } from 'next/navigation';
import { createContext, useContext, useRef, useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { useLanguage } from '@web/i18n/provider';
import { bookingsFormAction, bookingsInlineAction } from '../bookings-actions';
import { productionFormAction, productionInlineAction } from '../production-actions';
import { mutationNavigation, type MutationFailure, type MutationReply } from '../mutation-reply';
import { PendingIcon, PendingLabel } from './AdminPending';

type FormAction = (data: FormData) => Promise<void>;
type InlineAction = (data: FormData) => Promise<MutationReply | void>;
type FormProps = Omit<ComponentProps<'form'>, 'action' | 'onSubmit'> & {
  onPendingChange?: ((pending: boolean) => void) | undefined;
};

const Submission = createContext<{ pending: boolean; data: FormData | null; refreshing: boolean }>({ pending: false, data: null, refreshing: false });
export function useAdminSubmission() {
  const submission = useContext(Submission);
  const fallback = useFormStatus();
  return submission.pending ? submission : { ...fallback, refreshing: false };
}

const errors = {
  en: {
    conflict: 'This data changed while you were editing. Keep a copy of your edits before reloading.',
    invalid: 'Could not save the change. Check the fields and try again.',
    failed: 'Could not complete the request. Check whether it went through before retrying.',
  },
  pt: {
    conflict: 'Os dados mudaram durante a edição. Guarda uma cópia das alterações antes de recarregar.',
    invalid: 'Não foi possível guardar. Confirma os campos e tenta novamente.',
    failed: 'Não foi possível concluir o pedido. Confirma se foi aplicado antes de tentares novamente.',
  },
};

export function useMutationNavigation() {
  const router = useRouter();
  return (path: string, beforeNavigate?: () => void) => {
    const navigation = mutationNavigation(new URL(window.location.href), path);
    if (!navigation) return false;
    beforeNavigate?.();
    if (navigation.kind === 'refresh') router.refresh();
    else router.push(navigation.href, { scroll: navigation.scroll });
    return true;
  };
}

function unchanged(form: HTMLFormElement, submitted: FormData) {
  const current = new FormData(form);
  return [...current.keys()].every((name) => {
    const now = current.getAll(name);
    const before = submitted.getAll(name);
    return now.length === before.length && now.every((value, index) => {
      const previous = before[index];
      return typeof value === 'string' ? value === previous
        : previous instanceof File && value.name === previous.name && value.size === previous.size && value.lastModified === previous.lastModified;
    });
  });
}

export function AdminMutationForm({ action, submitAction = action, onPendingChange, children, ...props }: FormProps & {
  action: FormAction;
  submitAction?: InlineAction;
}) {
  const { language } = useLanguage();
  const navigate = useMutationNavigation();
  const locked = useRef(false);
  const [pending, startTransition] = useTransition();
  const [submitted, setSubmitted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<FormData | null>(null);
  const [error, setError] = useState<MutationFailure>();
  const [saved, setSaved] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || pending) return;
    const form = event.currentTarget;
    const formData = new FormData(form, (event.nativeEvent as SubmitEvent).submitter);
    const locationAtSubmit = window.location.pathname + window.location.search;
    locked.current = true;
    onPendingChange?.(true);
    setSubmitted(true);
    setData(formData);
    setError(undefined);
    setSaved(false);
    setRefreshing(false);
    // Keep the native validation/submitter, but avoid React resetting uncontrolled fields on failure.
    startTransition(async () => {
      try {
        const reply = await submitAction(formData);
        if (!form.isConnected || window.location.pathname + window.location.search !== locationAtSubmit) return;
        if (reply && 'error' in reply) setError(reply.error);
        else if (reply && !navigate(reply.path, () => {
          if (unchanged(form, formData)) form.reset();
          setSaved(true);
          setRefreshing(true);
        })) setError('failed');
      } catch (reason) {
        unstable_rethrow(reason);
        setError('failed');
      } finally {
        locked.current = false;
        setSubmitted(false);
        onPendingChange?.(false);
      }
    });
  }

  return (
    <Submission.Provider value={{ pending: submitted || pending, data, refreshing: pending && refreshing }}>
      <form {...props} action={action} onSubmit={submit}>
        {children}
        {error ? <p role="alert" className="col-span-full w-full text-sm text-ozora-coral sm:basis-full">{errors[language][error]}</p> : null}
        <span role="status" className="sr-only">{saved && !pending ? (language === 'pt' ? 'Alteração guardada.' : 'Change saved.') : ''}</span>
      </form>
    </Submission.Provider>
  );
}

export function ProductionMutationForm(props: FormProps) {
  return <AdminMutationForm {...props} action={productionFormAction} submitAction={productionInlineAction} />;
}

export function BookingsMutationForm(props: FormProps) {
  return <AdminMutationForm {...props} action={bookingsFormAction} submitAction={bookingsInlineAction} />;
}

export function MutationSubmit({ children, disabled, className = '', name, value, pendingLabel, icon, leadingIcon, ...props }: ComponentProps<'button'> & {
  pendingLabel?: string;
  icon?: boolean;
  leadingIcon?: ReactNode;
}) {
  const { language } = useLanguage();
  const { pending, data, refreshing } = useAdminSubmission();
  const active = pending && (!name || data?.get(name) === String(value));
  const text = refreshing ? (language === 'pt' ? 'A atualizar…' : 'Refreshing…') : pendingLabel;
  const label = text ? { label: text } : {};
  return (
    <button {...props} type="submit" className={`${className} disabled:opacity-60`} name={name} value={value} disabled={disabled || pending}>
      {leadingIcon ? <><PendingIcon pending={active} {...label}>{leadingIcon}</PendingIcon>{children}</> : icon
        ? <PendingIcon pending={active} {...label}>{children}</PendingIcon>
        : <PendingLabel pending={active} {...label}>{children}</PendingLabel>}
    </button>
  );
}

export function useMutationLock<Key extends string>() {
  const lock = useRef<Key | null>(null);
  const [active, setActive] = useState<Key | null>(null);

  async function run(key: Key, work: () => Promise<void>) {
    if (lock.current !== null) return;
    lock.current = key;
    setActive(key);
    try {
      await work();
    } finally {
      lock.current = null;
      setActive(null);
    }
  }

  return { active, lock, run };
}

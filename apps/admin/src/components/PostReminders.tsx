'use client';

import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import type { ReminderStatus } from 'tropical-nomads-api/social-reminders';
import { clearDeviceReminders, disablePostReminder, enablePostReminder, readPostReminder } from '../social-reminder-actions';
import { socialAction, socialFocus } from './SocialUI';

const copy = {
  en: {
    title: 'Post reminders', hint: 'Get a phone notification 1 hour and 5 minutes before this post. Only on this device.',
    enable: 'Remind me', disable: 'Stop for this post', clear: 'Turn off on this device',
    install: 'On iPhone (iOS 16.4+), add Nomads Admin to your Home Screen, then open it from there.',
    blocked: 'Notifications are blocked. Allow notifications for Nomads Admin in your device settings.',
    unsupported: 'This browser does not support these notifications.',
    inactive: 'Post reminders are not available right now.',
    late: 'There is no upcoming reminder for the saved schedule.',
    soon: 'Only the 5-minute reminder is still ahead.',
    on: 'Reminders are on for this post.', onSoon: 'The 5-minute reminder is on for this post.',
    off: 'Reminders are off for this post.', deviceOff: 'Reminders are off on this device.',
    other: 'This device is linked to another staff account. Turn off reminders from that account first.',
    loading: 'Checking reminders…', failed: 'Couldn’t update reminders. Try again.', retry: 'Try again',
    keyChanged: 'The device subscription changed. Turn off reminders on this device and then enable them again.',
  },
  pt: {
    title: 'Lembretes do post', hint: 'Receba uma notificação 1 hora e 5 minutos antes deste post. Só neste dispositivo.',
    enable: 'Lembrar-me', disable: 'Desativar para este post', clear: 'Desativar neste dispositivo',
    install: 'No iPhone (iOS 16.4 ou posterior), adicione o Nomads Admin à Tela de Início e abra por lá.',
    blocked: 'As notificações estão bloqueadas. Permita as notificações do Nomads Admin nos ajustes do dispositivo.',
    unsupported: 'Este navegador não é compatível com essas notificações.',
    inactive: 'Os lembretes de posts não estão disponíveis agora.',
    late: 'Não há mais lembretes futuros para o horário salvo.',
    soon: 'Ainda dá tempo de receber o lembrete de 5 minutos.',
    on: 'Lembretes ativados para este post.', onSoon: 'Lembrete de 5 minutos ativado para este post.',
    off: 'Lembretes desativados para este post.', deviceOff: 'Lembretes desativados neste dispositivo.',
    other: 'Este dispositivo já está vinculado a outra conta da equipe. Desative os lembretes nessa conta primeiro.',
    loading: 'Verificando lembretes…', failed: 'Não foi possível atualizar os lembretes. Tente novamente.', retry: 'Tentar novamente',
    keyChanged: 'A inscrição de notificações mudou. Desative os lembretes no dispositivo e ative novamente.',
  },
} as const;

type Message = keyof typeof copy.en;
type Phase = 'loading' | 'off' | 'install' | 'unsupported' | 'ready' | 'error';
type AppleNavigator = Navigator & { standalone?: boolean };

function needsHomeScreen(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios && (navigator as AppleNavigator).standalone !== true && !window.matchMedia('(display-mode: standalone)').matches;
}

function publicKeyBytes(publicKey: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(`${publicKey.replace(/-/g, '+').replace(/_/g, '/')}=`), (value) => value.charCodeAt(0));
}

function hasKey(subscription: PushSubscription, publicKey: string): boolean {
  const bound = subscription.options.applicationServerKey;
  if (!bound) return true;
  const bytes = publicKeyBytes(publicKey);
  const actual = new Uint8Array(bound);
  return bytes.length === actual.length && bytes.every((value, index) => value === actual[index]);
}

async function activeRegistration(): Promise<ServiceWorkerRegistration> {
  const registration = await navigator.serviceWorker.register('/social-reminders-sw.js', { updateViaCache: 'none' });
  if (registration.active) return registration;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('push worker did not activate')), 6000); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function PostReminders({ postId }: { postId: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const [phase, setPhase] = useState<Phase>('loading');
  const [status, setStatus] = useState<ReminderStatus>();
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [message, setMessage] = useState<Message>();
  const [working, setWorking] = useState(false);
  const [retry, setRetry] = useState(0);
  const registration = useRef<ServiceWorkerRegistration>(null);
  const subscription = useRef<PushSubscription>(null);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    let checking = false;
    async function refresh() {
      if (busy.current || checking) return;
      checking = true;
      try {
        let current = await readPostReminder(postId);
        if (!active || busy.current) return;
        if (!current.publicKey) return setPhase('off');
        if (needsHomeScreen()) return setPhase('install');
        if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
          return setPhase('unsupported');
        }
        registration.current ??= await activeRegistration();
        const allowed = Notification.permission;
        const local = allowed === 'granted' ? await registration.current.pushManager.getSubscription() : null;
        if (!active || busy.current) return;
        if (current.device || local) current = await readPostReminder(postId, local?.endpoint ?? null);
        if (!active || busy.current) return;
        subscription.current = local;
        setStatus(current);
        setPermission(allowed);
        setPhase(current.publicKey ? 'ready' : 'off');
      } catch {
        if (active && !busy.current) {
          setMessage(undefined);
          setPhase('error');
        }
      } finally {
        checking = false;
      }
    }
    function onVisible() {
      if (document.visibilityState === 'visible') void refresh();
    }
    void refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [postId, retry]);

  async function change(operation: 'enable' | 'disable' | 'clear') {
    if (busy.current || !status?.publicKey || !registration.current) return;
    busy.current = true;
    setWorking(true);
    setMessage(undefined);
    try {
      if (operation === 'enable') {
        const current = subscription.current;
        if (current && !hasKey(current, status.publicKey)) {
          setMessage('keyChanged');
          return;
        }
        // Safari requires subscribe() to run directly within the button gesture.
        // Loading the worker and fetching the public key happen before this click.
        const push = current ?? await registration.current.pushManager.subscribe({
          userVisibleOnly: true, applicationServerKey: publicKeyBytes(status.publicKey),
        });
        subscription.current = push;
        const result = await enablePostReminder(postId, push.toJSON(), language);
        if (result === 'other-account') setMessage('other');
        else if (result === 'unsupported') setMessage('unsupported');
        else if (result === 'too-late') {
          setStatus({ ...status, offsets: [] });
          setMessage('late');
        } else if (result) {
          setStatus(result);
          setMessage(!result.enabled ? 'late' : result.offsets.length === 1 ? 'onSoon' : 'on');
        } else setMessage('failed');
      } else if (operation === 'disable') {
        if (!await disablePostReminder(postId, subscription.current?.endpoint)) throw new Error('reminder not disabled');
        setStatus({ ...status, enabled: false });
        setMessage('off');
      } else {
        if (status.device && !await clearDeviceReminders(subscription.current?.endpoint)) throw new Error('device not disabled');
        // The server-side opt-out is authoritative if the browser/provider no longer has the endpoint.
        await subscription.current?.unsubscribe().catch(() => undefined);
        subscription.current = null;
        setStatus({ ...status, enabled: false, device: false });
        setMessage('deviceOff');
      }
    } catch {
      setMessage(Notification.permission === 'denied' ? 'blocked' : 'failed');
    } finally {
      setPermission(Notification.permission);
      setWorking(false);
      busy.current = false;
    }
  }

  const hint = phase === 'loading' ? text.loading : phase === 'off' ? text.inactive :
    phase === 'install' ? text.install : phase === 'unsupported' ? text.unsupported : phase === 'error' ? text.failed :
    permission === 'denied' ? text.blocked : status?.enabled ? text.on :
    status?.offsets.length === 1 ? text.soon : status?.offsets.length === 0 ? text.late : text.hint;
  return (
    <section aria-label={text.title} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ozora-cream">
          <Bell size={16} aria-hidden="true" className="shrink-0 text-ozora-turquoise" />{text.title}
        </h2>
        <p role="status" className="mt-1 break-words text-xs text-ozora-cream/75">{message ? text[message] : hint}</p>
      </div>
      {phase === 'ready' ? (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {status?.enabled || (permission !== 'denied' && Boolean(status?.offsets.length)) ? (
            <button type="button" className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream`}
              disabled={working} onClick={() => void change(status?.enabled ? 'disable' : 'enable')}>
              {status?.enabled ? text.disable : text.enable}
            </button>
          ) : null}
          {status?.device || message === 'keyChanged' ? (
            <button type="button" className={`min-h-11 rounded-lg px-2 text-xs font-semibold text-ozora-turquoise ${socialFocus}`}
              disabled={working} onClick={() => void change('clear')}>{text.clear}</button>
          ) : null}
        </div>
      ) : phase === 'error' ? (
        <button type="button" className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream`}
          onClick={() => { setMessage(undefined); setPhase('loading'); setRetry((value) => value + 1); }}>{text.retry}</button>
      ) : null}
    </section>
  );
}

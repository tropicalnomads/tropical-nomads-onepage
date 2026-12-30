'use client';

import {
  ArrowLeft, CalendarDays, CalendarRange, Check, ChevronDown, ChevronRight, ClipboardList, LayoutDashboard,
  LayoutGrid, LogOut, Mail, Menu, MessagesSquare, Package, Palette, QrCode, ShoppingBag, UsersRound, Wallet,
} from 'lucide-react';
import { useSearchParams, useSelectedLayoutSegments } from 'next/navigation';
import { createContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { adminLocation, workspacePaths, type AdminSection, type WorkArea } from '../admin-navigation';
import { leaveAction } from '../leave-action';
import type { StaffRole } from '../staff';
import { AdminLink } from './AdminLink';
import { PendingIcon } from './AdminPending';

const copy = {
  en: {
    events: 'Events', bookings: 'Bookings', door: 'Door staff', menu: 'Menu', workspace: 'Workspace navigation',
    sections: 'Go to', products: 'Products', shopDashboard: 'Dashboard',
    switchArea: 'Switch workspace', signOut: 'Sign out', overview: 'Overview', finances: 'Finances', catalog: 'Event catalog',
    artists: 'Artists', social: 'Social Media', tours: 'Tours', mail: 'Mail', shop: 'Shop', orders: 'Orders', scan: 'Check-in', parties: 'Parties', assigned: 'Assigned events', designer: 'Design studio',
  },
  pt: {
    events: 'Eventos', bookings: 'Bookings', door: 'Portaria', menu: 'Menu', workspace: 'Navegação da área',
    sections: 'Ir para', products: 'Produtos', shopDashboard: 'Painel',
    switchArea: 'Trocar de área', signOut: 'Sair', overview: 'Visão geral', finances: 'Finanças', catalog: 'Catálogo de eventos',
    artists: 'Artistas', social: 'Redes sociais', tours: 'Tours', mail: 'E-mail', shop: 'Loja', orders: 'Pedidos', scan: 'Validar ingressos', parties: 'Festas', assigned: 'Eventos atribuídos', designer: 'Estúdio de design',
  },
} satisfies Record<Locale, Record<WorkArea | AdminSection | 'door' | 'menu' | 'workspace' | 'sections' | 'products' | 'shopDashboard' | 'switchArea' | 'signOut' | 'assigned' | 'designer', string>>;

const eventLinks = [
  { id: 'overview', href: workspacePaths.events, icon: LayoutDashboard },
  { id: 'finances', href: '/finances', icon: Wallet },
  { id: 'catalog', href: '/admin/events', icon: CalendarDays },
  { id: 'artists', href: '/admin/artists', icon: UsersRound },
  { id: 'social', href: '/social', icon: CalendarDays },
  { id: 'scan', href: '/check-in', icon: QrCode },
] as const;
const shopLinks = [
  { id: 'overview', href: workspacePaths.shop, icon: LayoutDashboard },
  { id: 'shop', href: '/admin/shops', icon: ShoppingBag },
  { id: 'orders', href: '/admin/orders', icon: ClipboardList },
] as const;
const bookingLinks = [
  { id: 'overview', href: workspacePaths.bookings, icon: LayoutDashboard },
  { id: 'tours', href: '/bookings/tours', icon: CalendarRange },
  { id: 'parties', href: '/bookings/parties', icon: CalendarDays },
  { id: 'artists', href: '/bookings/artists', icon: UsersRound },
  { id: 'mail', href: '/bookings/mail', icon: Mail },
] as const;
const doorLinks = [
  { id: 'assigned', href: '/', icon: CalendarDays },
  { id: 'scan', href: '/check-in', icon: QrCode },
] as const;

const actionClass = 'inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-ozora-cream/75 transition hover:bg-white/10 hover:text-ozora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow';
const mobileFocus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow';
const mobileControl = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-center text-sm font-semibold leading-tight text-ozora-cream hover:bg-white/10 ${mobileFocus}`;

// Event pages supply their own filtered links to the existing mobile disclosure.
export const MobileEventMenuTarget = createContext<HTMLDivElement | null>(null);

type ShellArea = WorkArea | 'door';
type ShellSection = AdminSection | 'assigned';
type ShellCopy = (typeof copy)[Locale];

function sectionLabel(text: ShellCopy, area: ShellArea, section: ShellSection, mobile = false): string {
  if (area === 'shop' && section === 'overview') return text.shopDashboard;
  if (mobile && area === 'shop' && section === 'shop') return text.products;
  return text[section];
}

function shellLinks(area: ShellArea) {
  switch (area) {
    case 'door':
      return doorLinks;
    case 'bookings':
      return bookingLinks;
    case 'shop':
      return shopLinks;
    case 'events':
      return eventLinks;
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

function shellTint(area: ShellArea): string {
  switch (area) {
    case 'bookings':
      return 'bg-ozora-yellow/15 text-ozora-yellow';
    case 'shop':
      return 'bg-ozora-coral/15 text-ozora-coral';
    case 'events':
    case 'door':
      return 'bg-ozora-turquoise/15 text-ozora-turquoise';
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

function ShellAreaIcon({ area }: { area: ShellArea }) {
  switch (area) {
    case 'bookings':
      return <UsersRound size={18} aria-hidden="true" />;
    case 'shop':
      return <ShoppingBag size={18} aria-hidden="true" />;
    case 'door':
      return <QrCode size={18} aria-hidden="true" />;
    case 'events':
      return <CalendarDays size={18} aria-hidden="true" />;
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

export function AdminSignOut({ compact = false, inWorkspaceChooser = false, inMobileMenu = false }: {
  compact?: boolean;
  inWorkspaceChooser?: boolean;
  inMobileMenu?: boolean;
} = {}) {
  return (
    <form action={leaveAction} className={inWorkspaceChooser ? 'md:ml-auto' : undefined}>
      <SignOutSubmit compact={compact} inWorkspaceChooser={inWorkspaceChooser} inMobileMenu={inMobileMenu} />
    </form>
  );
}

function SignOutSubmit({ compact, inWorkspaceChooser, inMobileMenu }: { compact: boolean; inWorkspaceChooser: boolean; inMobileMenu: boolean }) {
  const { language } = useLanguage();
  const { pending } = useFormStatus();
  const icon = <PendingIcon pending={pending} label={language === 'pt' ? 'A sair…' : 'Signing out…'}><LogOut size={16} aria-hidden="true" /></PendingIcon>;
  const control = inMobileMenu ? `${mobileControl} w-full` : actionClass;
  const designerControl = compact ? 'min-w-11 justify-center max-lg:border max-lg:border-white/15 max-lg:bg-white/5 max-lg:text-ozora-cream max-lg:focus-visible:outline-offset-2' : '';
  const chooserControl = inWorkspaceChooser ? 'admin-workspace-secondary max-md:rounded-xl max-md:border max-md:border-transparent max-md:hover:border-white/10' : '';
  return (
    <button type="submit" disabled={pending} className={`${control} ${designerControl} ${chooserControl} disabled:opacity-70`}>
      {inWorkspaceChooser ? <span className="admin-workspace-secondary-icon">{icon}</span> : icon}
      <span>{copy[language].signOut}</span>
    </button>
  );
}

function MobileWorkspaceMenu({ area, current, pathname, text, tint, eventMenuRef }: {
  area: ShellArea;
  current: ShellSection;
  pathname: string;
  text: ShellCopy;
  tint: string;
  eventMenuRef?: (element: HTMLDivElement | null) => void;
}) {
  const search = useSearchParams();
  const disclosure = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  function closeToTrigger() {
    if (!disclosure.current?.open) return;
    disclosure.current.open = false;
    trigger.current?.focus();
  }

  useEffect(() => {
    function dismissOutside(event: Event) {
      const details = disclosure.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || !disclosure.current?.open) return;
      event.preventDefault();
      closeToTrigger();
    }

    const desktop = window.matchMedia('(min-width: 1024px)');
    function dismissOnDesktop(event: MediaQueryListEvent) {
      if (event.matches && disclosure.current) disclosure.current.open = false;
    }

    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', dismissOnEscape);
    desktop.addEventListener('change', dismissOnDesktop);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', dismissOnEscape);
      desktop.removeEventListener('change', dismissOnDesktop);
    };
  }, []);

  // Keep the link visible while navigation is pending. A link to the exact current URL won't change the key.
  function closeIfCurrent(href: string) {
    const { pathname, search, hash } = window.location;
    if (href === `${pathname}${search}${hash}`) closeToTrigger();
  }

  return (
    <details key={`${pathname}?${search}`} ref={disclosure} className="group shrink-0 lg:hidden">
      <summary ref={trigger} className={`${mobileControl} cursor-pointer list-none group-open:border-ozora-turquoise/50 group-open:bg-ozora-turquoise/10 [&::-webkit-details-marker]:hidden`}>
        <Menu size={18} aria-hidden="true" />
        {text.menu}
        <ChevronDown size={14} className="group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="absolute inset-x-4 top-full z-30 ml-auto mt-2 max-h-[calc(100dvh-5rem-env(safe-area-inset-bottom))] max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-white/20 bg-ozora-navy p-2.5 shadow-2xl sm:left-7 sm:right-7">
        {eventMenuRef && <div ref={eventMenuRef} className="mb-2 border-b border-white/15 pb-2 empty:hidden md:hidden" />}
        <p aria-hidden="true" className="px-3 pb-1 pt-1.5 text-xs font-bold uppercase tracking-widest text-ozora-cream/75">{text.sections}</p>
        <nav aria-label={text.workspace}>
          <ul className="space-y-0.5">
            {shellLinks(area).map(({ id, href, icon }) => {
              const Icon = id === 'social' ? MessagesSquare : id === 'shop' ? Package : icon;
              const active = current === id;
              return (
                <li key={id}>
                  <AdminLink href={href} onNavigate={() => closeIfCurrent(href)} aria-current={active ? (pathname === href ? 'page' : 'location') : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl border px-3 py-1.5 text-[0.9375rem] font-semibold leading-tight ${mobileFocus} ${active ? `border-white/10 ${tint}` : 'border-transparent text-ozora-cream hover:bg-white/10'}`}>
                    <Icon size={18} className="shrink-0" aria-hidden="true" />
                    <span className="flex-1">{sectionLabel(text, area, id, true)}</span>
                    {active && <Check size={18} className="shrink-0" aria-hidden="true" />}
                  </AdminLink>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className={`mt-2 grid gap-2 border-t border-white/15 pt-2 ${area === 'door' ? '' : 'grid-cols-[3fr_2fr]'}`}>
          {area !== 'door' && <AdminLink href="/" className={mobileControl}><LayoutGrid size={16} className="shrink-0" aria-hidden="true" />{text.switchArea}</AdminLink>}
          <AdminSignOut inMobileMenu />
        </div>
      </div>
    </details>
  );
}

export function AdminShell({ role, children }: { role: StaffRole | 'denied' | 'signed-out'; children: ReactNode }) {
  // An intercepted modal changes the URL, but the shell still surrounds the original page.
  const pathname = `/${useSelectedLayoutSegments().join('/')}`;
  const [eventMenuTarget, setEventMenuTarget] = useState<HTMLDivElement | null>(null);
  const { language } = useLanguage();
  const text = copy[language];
  const location = adminLocation(pathname);
  const door = role === 'door';
  const designer = role === 'designer';
  const designerPath = pathname === '/social' || pathname.startsWith('/social/');

  if (designer) {
    if (!designerPath) return <div className="flex min-h-dvh flex-col">{children}</div>;
    return (
      <div className="min-h-dvh bg-gradient-to-b from-ozora-turquoise/5 via-transparent" data-admin-area="designer">
        <header className="sticky top-0 z-30 border-b border-ozora-turquoise/20 bg-ozora-navy/95 backdrop-blur">
          <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:px-7">
            <nav aria-label={text.workspace} className="min-w-0">
              <AdminLink href="/social" aria-current={pathname === '/social' ? 'page' : 'location'} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl pr-3 text-ozora-cream motion-safe:transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ozora-turquoise/15 text-ozora-turquoise"><Palette size={20} aria-hidden="true" /></span>
                <span className="min-w-0"><span className="block font-display text-base font-bold leading-tight sm:text-lg">{text.designer}</span><span className="block text-xs font-medium text-ozora-cream/70">{text.social}</span></span>
              </AdminLink>
            </nav>
            <AdminSignOut compact />
          </div>
        </header>
        {children}
      </div>
    );
  }
  if ((!door && (role !== 'admin' || !location)) || (door && pathname !== '/' && pathname !== '/check-in')) {
    return <div className="flex min-h-dvh flex-col">{children}</div>;
  }

  const area: ShellArea = door ? 'door' : location?.area ?? 'events';
  const current = door ? (pathname === '/' ? 'assigned' : 'scan') : location?.section ?? 'overview';
  const links = shellLinks(area);
  const compact = !door && location?.eventDetail === true;
  const tint = shellTint(area);
  const home = area === 'door' ? '/' : workspacePaths[area];
  const switchLink = !door ? (
    <AdminLink href="/" className={actionClass}><ArrowLeft size={16} aria-hidden="true" />{text.switchArea}</AdminLink>
  ) : null;
  const nav = (
    <nav aria-label={text.workspace}>
      <ul className="space-y-1">
        {links.map(({ id, href, icon: Icon }) => (
          <li key={id}>
            <AdminLink href={href} aria-current={current === id ? (pathname === href ? 'page' : 'location') : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow ${current === id ? tint : 'text-ozora-cream/75 hover:bg-white/10 hover:text-ozora-cream'}`}>
              <Icon size={18} aria-hidden="true" />
              {sectionLabel(text, area, id)}
            </AdminLink>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <div className="min-h-dvh" data-admin-area={area}>
      <header className="relative z-30 border-b border-white/10 bg-ozora-navy">
        <div className="mx-auto flex min-h-16 w-full max-w-[100rem] items-center justify-between gap-3 px-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <AdminLink href={home} aria-labelledby="admin-shell-workspace" aria-describedby="admin-shell-section" className={`flex min-w-0 items-center gap-2.5 font-display text-lg font-bold text-ozora-cream max-lg:min-h-11 max-lg:rounded-xl max-lg:py-1 max-lg:leading-tight lg:shrink-0 ${mobileFocus}`}>
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl max-lg:size-10 ${tint}`}><ShellAreaIcon area={area} /></span>
              <span>
                <span id="admin-shell-workspace" className="block">{text[area]}</span>
                <span id="admin-shell-section" className="mt-0.5 block text-xs font-medium text-ozora-cream/80 lg:hidden">{sectionLabel(text, area, current, true)}</span>
              </span>
            </AdminLink>
            {current !== 'overview' && current !== 'assigned' && current !== area && (
              <span className="hidden items-center gap-2 text-sm text-ozora-cream/65 lg:flex">
                <ChevronRight size={14} aria-hidden="true" />{text[current]}
              </span>
            )}
          </div>
          <div className="hidden items-center gap-2 lg:flex">{switchLink}<AdminSignOut /></div>
          <MobileWorkspaceMenu area={area} current={current} pathname={pathname} text={text} tint={tint}
            eventMenuRef={compact ? setEventMenuTarget : undefined} />
          {compact && <details key={pathname} className="group hidden lg:block">
            <summary className={`${actionClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
              <Menu size={18} aria-hidden="true" />{text.menu}<ChevronDown size={14} className="group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="absolute right-4 top-full z-30 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-ozora-navy p-3 shadow-2xl sm:right-7">
              {nav}
            </div>
          </details>}
        </div>
      </header>
      <div className={`mx-auto w-full max-w-[100rem] ${compact ? '' : 'lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]'}`}>
        {!compact && <aside className="hidden min-h-[calc(100dvh-4rem)] border-r border-white/10 bg-ozora-navy/55 p-4 lg:block">{nav}</aside>}
        <div className="min-w-0">
          <MobileEventMenuTarget.Provider value={compact ? eventMenuTarget : null}>{children}</MobileEventMenuTarget.Provider>
        </div>
      </div>
    </div>
  );
}

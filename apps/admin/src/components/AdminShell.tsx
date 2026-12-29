'use client';

import {
  ArrowLeft, CalendarDays, CalendarRange, ChevronDown, ChevronRight, ClipboardList, LayoutDashboard,
  LogOut, Mail, Menu, Palette, QrCode, ShoppingBag, UsersRound, Wallet,
} from 'lucide-react';
import { useSelectedLayoutSegments } from 'next/navigation';
import type { ReactNode } from 'react';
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
    switchArea: 'Switch workspace', signOut: 'Sign out', overview: 'Overview', finances: 'Finances', catalog: 'Event catalog',
    artists: 'Artists', social: 'Social Media', tours: 'Tours', mail: 'Mail', shop: 'Shop', orders: 'Orders', scan: 'Check-in', parties: 'Parties', assigned: 'Assigned events', designer: 'Design studio',
  },
  pt: {
    events: 'Eventos', bookings: 'Bookings', door: 'Portaria', menu: 'Menu', workspace: 'Navegação da área',
    switchArea: 'Trocar de área', signOut: 'Sair', overview: 'Visão geral', finances: 'Finanças', catalog: 'Catálogo de eventos',
    artists: 'Artistas', social: 'Redes sociais', tours: 'Tours', mail: 'E-mail', shop: 'Loja', orders: 'Pedidos', scan: 'Validar ingressos', parties: 'Festas', assigned: 'Eventos atribuídos', designer: 'Estúdio de design',
  },
  } satisfies Record<Locale, Record<WorkArea | AdminSection | 'door' | 'menu' | 'workspace' | 'switchArea' | 'signOut' | 'assigned' | 'designer', string>>;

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

type ShellArea = WorkArea | 'door';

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

export function AdminSignOut({ compact = false, inWorkspaceChooser = false }: {
  compact?: boolean;
  inWorkspaceChooser?: boolean;
} = {}) {
  return (
    <form action={leaveAction} className={inWorkspaceChooser ? 'md:ml-auto' : undefined}>
      <SignOutSubmit compact={compact} inWorkspaceChooser={inWorkspaceChooser} />
    </form>
  );
}

function SignOutSubmit({ compact, inWorkspaceChooser }: { compact: boolean; inWorkspaceChooser: boolean }) {
  const { language } = useLanguage();
  const { pending } = useFormStatus();
  const icon = <PendingIcon pending={pending} label={language === 'pt' ? 'A sair…' : 'Signing out…'}><LogOut size={16} aria-hidden="true" /></PendingIcon>;
  return (
    <button type="submit" disabled={pending} className={`${actionClass} disabled:opacity-70 ${compact ? 'min-w-11 justify-center' : ''} ${inWorkspaceChooser ? 'admin-workspace-secondary max-md:rounded-xl max-md:border max-md:border-transparent max-md:hover:border-white/10' : ''}`}>
      {inWorkspaceChooser ? <span className="admin-workspace-secondary-icon">{icon}</span> : icon}
      <span className={compact ? 'sr-only sm:not-sr-only' : undefined}>{copy[language].signOut}</span>
    </button>
  );
}

export function AdminShell({ role, children }: { role: StaffRole | 'denied' | 'signed-out'; children: ReactNode }) {
  // An intercepted modal changes the URL, but the shell still surrounds the original page.
  const pathname = `/${useSelectedLayoutSegments().join('/')}`;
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
              {area === 'shop' && id === 'overview' ? (language === 'pt' ? 'Painel' : 'Dashboard') : text[id]}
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
            <AdminLink href={home} className="flex shrink-0 items-center gap-2.5 font-display text-lg font-bold text-ozora-cream">
              <span className={`grid size-9 place-items-center rounded-xl ${tint}`}><ShellAreaIcon area={area} /></span>
              {text[area]}
            </AdminLink>
            {current !== 'overview' && current !== 'assigned' && current !== area && (
              <span className="hidden items-center gap-2 text-sm text-ozora-cream/65 sm:flex">
                <ChevronRight size={14} aria-hidden="true" />{text[current]}
              </span>
            )}
          </div>
          <div className="hidden items-center gap-2 lg:flex">{switchLink}<AdminSignOut /></div>
          <details key={pathname} className={`group ${compact ? '' : 'lg:hidden'}`}>
            <summary className={`${actionClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
              <Menu size={18} aria-hidden="true" />{text.menu}<ChevronDown size={14} className="group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="absolute right-4 top-full z-30 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-ozora-navy p-3 shadow-2xl sm:right-7">
              {nav}
              <div className="mt-2 border-t border-white/10 pt-2 lg:hidden">{switchLink}<AdminSignOut /></div>
            </div>
          </details>
        </div>
      </header>
      <div className={`mx-auto w-full max-w-[100rem] ${compact ? '' : 'lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]'}`}>
        {!compact && <aside className="hidden min-h-[calc(100dvh-4rem)] border-r border-white/10 bg-ozora-navy/55 p-4 lg:block">{nav}</aside>}
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

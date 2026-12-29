'use client';

import { ArrowRight, CalendarDays, ShoppingBag, Users } from 'lucide-react';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { workspacePaths, type WorkArea } from '../admin-navigation';
import { AdminSignOut } from './AdminShell';
import { WorkspaceInstall } from './WorkspaceInstall';
import { AdminLink } from './AdminLink';

const labels: Record<
  Locale,
  {
    title: string;
    mobileTitle: string;
    body: string;
    open: string;
    bookingsTitle: string;
    bookingsBody: string;
    eventsTitle: string;
    eventsBody: string;
    shopTitle: string;
    shopBody: string;
  }
> = {
  en: {
    title: 'Where do you want to start?',
    mobileTitle: 'Admin workspaces',
    body: 'Choose a workspace to get started.',
    open: 'Open',
    bookingsTitle: 'Bookings',
    bookingsBody: 'Who is in Europe, and which parties can book them.',
    eventsTitle: 'Events',
    eventsBody: 'Results, tickets, guest lists, and what is still short for the year.',
    shopTitle: 'Shop',
    shopBody: 'Products, stock alerts, sales and payments.',
  },
  pt: {
    title: 'Por onde você começa?',
    mobileTitle: 'Áreas do admin',
    body: 'Escolha uma área para começar.',
    open: 'Abrir',
    bookingsTitle: 'Bookings',
    bookingsBody: 'Quem está na Europa e quais festas podem reservar.',
    eventsTitle: 'Eventos',
    eventsBody: 'Resultado, ingressos, listas e o que ainda está em aberto no ano.',
    shopTitle: 'Loja',
    shopBody: 'Produtos, alertas de estoque, vendas e pagamentos.',
  },
};

function iconWell(area: WorkArea): string {
  switch (area) {
    case 'bookings':
      return 'bg-ozora-yellow/10 text-ozora-yellow';
    case 'shop':
      return 'bg-ozora-coral/10 text-ozora-coral';
    case 'events':
      return 'bg-ozora-turquoise/10 text-ozora-turquoise';
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

function cardClass(area: WorkArea): string {
  switch (area) {
    case 'bookings':
      return 'hover:border-ozora-yellow/45 focus-visible:ring-ozora-yellow';
    case 'shop':
      return 'hover:border-ozora-coral/45 focus-visible:ring-ozora-coral';
    case 'events':
      return 'hover:border-ozora-turquoise/45 focus-visible:ring-ozora-turquoise';
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

function actionClass(area: WorkArea): string {
  switch (area) {
    case 'bookings':
      return 'text-ozora-yellow';
    case 'shop':
      return 'text-ozora-coral';
    case 'events':
      return 'text-ozora-turquoise';
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

function AreaIcon({ area }: { area: WorkArea }) {
  switch (area) {
    case 'bookings':
      return <Users size={22} aria-hidden="true" />;
    case 'shop':
      return <ShoppingBag size={22} aria-hidden="true" />;
    case 'events':
      return <CalendarDays size={22} aria-hidden="true" />;
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

function ChoiceCard({
  area,
  title,
  body,
  open,
}: {
  area: WorkArea;
  title: string;
  body: string;
  open: string;
}) {
  return (
    <AdminLink
      href={workspacePaths[area]}
      className={`group flex min-h-[3.25rem] items-center justify-between gap-3 rounded-xl border border-white/10 bg-ozora-navy/55 px-3 py-1.5 transition hover:bg-ozora-navy/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-ozora-navy md:min-h-80 md:flex-col md:items-stretch md:gap-0 md:rounded-[2rem] md:bg-ozora-navy/45 md:p-8 md:shadow-[0_18px_50px_rgba(0,0,0,0.16)] md:hover:-translate-y-0.5 ${cardClass(area)}`}
    >
      <span className="flex min-w-0 items-center gap-3 md:block">
        <span className={`grid size-9 shrink-0 place-items-center rounded-lg md:size-12 md:rounded-2xl ${iconWell(area)}`}>
          <AreaIcon area={area} />
        </span>
        <span className="min-w-0 break-words font-display text-lg font-bold leading-tight tracking-tight text-ozora-cream md:mt-6 md:block md:text-3xl">{title}</span>
        <span className="mt-3 hidden max-w-sm text-sm leading-relaxed text-ozora-cream/65 md:block">{body}</span>
      </span>
      <span className={`inline-flex shrink-0 items-center gap-2 text-sm font-bold md:mt-8 ${actionClass(area)}`}>
        <span className="hidden md:inline">{open}</span>
        <ArrowRight size={16} className="motion-safe:transition motion-safe:group-hover:translate-x-1" aria-hidden="true" />
      </span>
    </AdminLink>
  );
}

export function WorkspaceHome() {
  const { language } = useLanguage();
  const text = labels[language];
  const choices: { area: WorkArea; title: string; body: string }[] = [
    { area: 'events', title: text.eventsTitle, body: text.eventsBody },
    { area: 'bookings', title: text.bookingsTitle, body: text.bookingsBody },
    { area: 'shop', title: text.shopTitle, body: text.shopBody },
  ];
  return (
    <main className="admin-workspace-chooser flex flex-1 md:px-8 md:py-16">
      <div className="mx-auto my-auto flex w-full max-w-sm flex-col md:max-w-6xl">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-ozora-turquoise md:mb-3">Tropical Nomads · Admin</p>
        <h1 className="max-w-2xl break-words font-display text-3xl font-bold tracking-tight text-ozora-cream md:text-5xl">
          <span className="md:hidden">{text.mobileTitle}</span>
          <span className="hidden md:inline">{text.title}</span>
        </h1>
        <p className="mt-4 hidden max-w-xl text-base leading-relaxed text-ozora-cream/65 md:block">{text.body}</p>
        <nav aria-label={text.mobileTitle} className="mt-3 grid grid-cols-1 gap-2 md:mt-10 md:gap-4 lg:grid-cols-3">
          {choices.map((choice) => (
            <ChoiceCard key={choice.area} area={choice.area} title={choice.title} body={choice.body} open={text.open} />
          ))}
        </nav>
        <footer className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-2 md:mt-6 md:flex-row md:items-start md:justify-between md:border-0 md:pt-0">
          <WorkspaceInstall />
          <AdminSignOut inWorkspaceChooser />
        </footer>
      </div>
    </main>
  );
}

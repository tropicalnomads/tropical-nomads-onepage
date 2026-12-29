'use client';

import { ArrowRight, CalendarDays, ShoppingBag, Users } from 'lucide-react';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { workspacePaths, type WorkArea } from '../admin-navigation';
import { AdminSignOut } from './AdminShell';
import { WorkspaceInstall } from './WorkspaceInstall';

const labels: Record<
  Locale,
  {
    title: string;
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
    <a
      href={workspacePaths[area]}
      className={`group flex min-h-72 flex-col justify-between rounded-[2rem] border border-white/10 bg-ozora-navy/45 p-7 shadow-[0_18px_50px_rgba(0,0,0,0.16)] transition hover:-translate-y-0.5 hover:bg-ozora-navy/75 focus-visible:outline-none focus-visible:ring-2 md:min-h-80 md:p-8 ${cardClass(area)}`}
    >
      <span>
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${iconWell(area)}`}>
          <AreaIcon area={area} />
        </span>
        <span className="mt-6 block font-display text-3xl font-bold tracking-tight text-ozora-cream">{title}</span>
        <span className="mt-3 block max-w-sm text-sm leading-relaxed text-ozora-cream/65">{body}</span>
      </span>
      <span className={`mt-8 inline-flex items-center gap-2 text-sm font-bold ${actionClass(area)}`}>
        {open}
        <ArrowRight size={16} className="transition group-hover:translate-x-1" aria-hidden="true" />
      </span>
    </a>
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
    <main className="flex flex-1 px-5 py-12 md:px-8 md:py-16">
      <div className="mx-auto flex w-full max-w-6xl flex-col justify-center">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-ozora-turquoise">Tropical Nomads · Admin</p>
        <h1 className="max-w-2xl font-display text-4xl font-bold tracking-tight text-ozora-cream md:text-5xl">{text.title}</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ozora-cream/65">{text.body}</p>
        <WorkspaceInstall />
        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {choices.map((choice) => (
            <ChoiceCard key={choice.area} area={choice.area} title={choice.title} body={choice.body} open={text.open} />
          ))}
        </div>
        <footer className="mt-6 flex justify-end"><AdminSignOut /></footer>
      </div>
    </main>
  );
}

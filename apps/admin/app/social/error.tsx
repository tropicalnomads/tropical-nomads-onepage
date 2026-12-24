'use client';

import { AlertCircle, ArrowLeft, RotateCw } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@web/i18n/provider';
import { socialAction, socialHero } from '../../src/components/SocialUI';

export default function SocialError() {
  const { language } = useLanguage();
  const pathname = usePathname();
  const pt = language === 'pt';

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-7">
      <section className={socialHero}>
        <div role="alert">
          <span className="mb-4 grid size-11 place-items-center rounded-2xl bg-ozora-coral/15 text-ozora-coral"><AlertCircle size={22} aria-hidden="true" /></span>
          <h1 className="font-display text-2xl font-bold text-ozora-cream sm:text-3xl">{pt ? 'Algo correu mal' : 'Something went wrong'}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ozora-cream/75">{pt ? 'Não foi possível concluir o pedido. Atualiza a página e tenta novamente.' : 'The request couldn’t be completed. Refresh the page and try again.'}</p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => window.location.reload()} className={`${socialAction} border-transparent bg-ozora-yellow text-ozora-ink hover:bg-ozora-cream`}><RotateCw size={16} aria-hidden="true" />{pt ? 'Atualizar página' : 'Refresh page'}</button>
          {pathname !== '/social' ? <a href="/social" className={`${socialAction} border-white/15 text-ozora-cream hover:bg-white/10`}><ArrowLeft size={16} aria-hidden="true" />{pt ? 'Redes sociais' : 'Social Media'}</a> : null}
        </div>
      </section>
    </div>
  );
}

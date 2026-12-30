'use client';

import { Facebook, Globe2, Instagram, Link2, Plus } from 'lucide-react';
import { defaultInstagramPages, facebookEventCreateUrl, missingListingTodos } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { savePartyPromoAction } from '../social-actions';
import { SocialExternalLink, SocialForm, SocialFormNotice, SocialSubmit, socialField, socialPanel } from './SocialUI';

const copy = {
  en: {
    title: 'Instagram and listings', save: 'Save promotion links', instagram: 'Instagram pages', other: 'Other platform',
    saving: 'Saving…', saved: 'Promotion links saved.', invalid: 'Enter a valid Facebook event URL.',
    missing: 'Missing listing', notNeeded: 'Not needed', listings: 'Listing platforms', open: 'Open link', url: 'Listing URL',
    subtitle: 'Keep the event’s promotion destinations in one place.',
    facebookHelp: 'Facebook does not let apps create events. Create the event on Facebook, then paste the event URL here.',
    createFacebook: 'Create Facebook event',
    instagramHint: 'Enter one page URL per line.', instagramEmpty: 'No Instagram pages added yet.',
    page: 'Instagram page', links: 'Instagram page links', name: 'Platform name', draft: 'Draft', listed: 'Listed', noUrl: 'No link yet',
  },
  pt: {
    title: 'Instagram e listagens', save: 'Guardar links de promoção', instagram: 'Páginas de Instagram', other: 'Outra plataforma',
    saving: 'A guardar…', saved: 'Links de promoção guardados.', invalid: 'Introduz um URL válido para o evento do Facebook.',
    missing: 'Listagem em falta', notNeeded: 'Não é necessário', listings: 'Plataformas de divulgação', open: 'Abrir link', url: 'URL da listagem',
    subtitle: 'Reúne num só lugar os canais de divulgação deste evento.',
    facebookHelp: 'O Facebook não deixa as apps criar eventos. Cria o evento no Facebook e cola aqui o URL.',
    createFacebook: 'Criar evento no Facebook',
    instagramHint: 'Introduz um URL por linha.', instagramEmpty: 'Ainda não foram adicionadas páginas de Instagram.',
    page: 'Página de Instagram', links: 'Links das páginas de Instagram', name: 'Nome da plataforma', draft: 'Rascunho', listed: 'Publicado', noUrl: 'Ainda sem link',
  },
} as const;

const platformFields = [
  { title: 'Facebook', field: 'facebook', checkbox: 'facebookNotNeeded' },
  { title: 'Goabase', field: 'goabase', checkbox: 'goabaseNotNeeded' },
  { title: 'Resident Advisor', field: 'residentAdvisor', checkbox: 'raNotNeeded' },
  { title: 'Eventbrite', field: 'eventbrite', checkbox: 'eventbriteNotNeeded' },
] as const;
const promoCard = 'min-w-0 space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3 sm:p-4 max-md:space-y-2 max-md:rounded-xl';
const promoField = `${socialField} max-md:min-h-11 max-md:min-w-0 max-md:px-2.5 max-md:py-2`;
const listingCard = `${promoCard} max-md:[&>a]:flex max-md:[&>a]:w-full`;

export function EventPromoLinks({
  partyId,
  title,
  city,
  country,
  links,
}: {
  partyId: string;
  title: string;
  city?: string;
  country?: string;
  links?: { goabase?: string; eventbrite?: string; residentAdvisor?: string; facebook?: string; instagram?: string | readonly string[]; listings?: { name: string; url?: string }[]; listingStatus?: Record<string, string> };
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const defaults = defaultInstagramPages({ title, city, country });
  const todos = missingListingTodos({
    goabase: links?.goabase,
    residentAdvisor: links?.residentAdvisor,
    eventbrite: links?.eventbrite,
    facebook: links?.facebook,
    listingStatus: links?.listingStatus,
  });
  const instagram = !links?.instagram ? defaults.map((page) => page.url) : typeof links.instagram === 'string' ? [links.instagram] : links.instagram;

  return (
    <SocialForm action={savePartyPromoAction} className={`${socialPanel} mt-6 space-y-6 max-md:mt-4 max-md:space-y-4 max-md:rounded-2xl max-md:p-3`}
      onSaved={(data, form) => {
        const fields = ['listingName', 'listingUrl'].map((name) => form.elements.namedItem(name));
        if (fields.every((input) => input instanceof HTMLInputElement && input.value === data.get(input.name))) {
          fields.forEach((input) => { if (input instanceof HTMLInputElement) input.value = ''; });
        }
      }}>
      <input type="hidden" name="id" value={partyId} />
      <header className="flex items-start gap-3 max-md:gap-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ozora-turquoise/15 text-ozora-turquoise max-md:size-9"><Link2 size={20} aria-hidden="true" /></span>
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-bold text-ozora-cream max-md:text-lg">{text.title}</h2>
          <p className="mt-1 text-sm text-ozora-cream/70">{text.subtitle}</p>
        </div>
      </header>
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ozora-cream"><Instagram size={18} className="text-ozora-coral" aria-hidden="true" />{text.instagram}</h3>
        {instagram.some(Boolean) ? (
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {[...new Set(instagram.filter(Boolean))].map((url) => {
              const handle = /^https?:\/\/(?:www\.)?instagram\.com\/([^/?#]+)\/?(?:[?#].*)?$/i.exec(url)?.[1];
              return (
                <li key={url} className={`${promoCard} max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:gap-2 max-md:space-y-0`}>
                  <div className="min-w-0 space-y-3 max-md:space-y-1">
                    <p className="break-all text-sm font-bold text-ozora-cream">{handle ? `@${handle}` : text.page}</p>
                    {!handle ? <p className="break-all text-xs text-ozora-cream/70">{url}</p> : null}
                  </div>
                  <SocialExternalLink href={url}>{text.open}<span className="sr-only">: {handle ? `@${handle}` : url}</span></SocialExternalLink>
                </li>
              );
            })}
          </ul>
        ) : <p className="rounded-xl border border-dashed border-white/15 p-3 text-sm text-ozora-cream/70">{text.instagramEmpty}</p>}
        <label className="block space-y-1.5 text-sm font-semibold text-ozora-cream">
          {text.links}
          <span className="block text-xs font-normal text-ozora-cream/70">{text.instagramHint}</span>
          <textarea name="instagram" inputMode="url" defaultValue={instagram.join('\n')} rows={Math.min(4, Math.max(2, instagram.length))} className={`${promoField} resize-y leading-relaxed`} />
        </label>
      </section>
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ozora-cream"><Globe2 size={18} className="text-ozora-turquoise" aria-hidden="true" />{text.listings}</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {platformFields.map(({ title: platform, field, checkbox }) => {
            const url = links?.[field];
            const status = links?.listingStatus?.[field];
            const missing = todos.includes(platform);
            return (
              <section key={field} className={listingCard}>
                <div className="contents max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-1">
                  <h4 className="flex items-center gap-2 font-bold text-ozora-cream">{field === 'facebook' ? <Facebook size={16} className="text-ozora-turquoise" aria-hidden="true" /> : null}{platform}</h4>
                  <p className={`inline-flex rounded-lg px-2 py-1 text-xs font-bold md:mt-3 ${missing ? 'bg-ozora-coral/15 text-ozora-coral' : status === 'not_needed' || status === 'draft' ? 'bg-white/10 text-ozora-cream/75' : 'bg-ozora-turquoise/15 text-ozora-turquoise'}`}>{missing ? text.missing : status === 'not_needed' ? text.notNeeded : status === 'draft' ? text.draft : text.listed}</p>
                </div>
                {field === 'facebook' ? <p className="text-xs leading-5 text-ozora-cream/70">{text.facebookHelp}</p> : null}
                {url ? <SocialExternalLink href={url}>{text.open}<span className="sr-only">: {platform}</span></SocialExternalLink> : field === 'facebook' ? <SocialExternalLink href={facebookEventCreateUrl}>{text.createFacebook}</SocialExternalLink> : null}
                <label className="block space-y-1.5 text-sm text-ozora-cream">
                  <span>{text.url}<span className="sr-only">: {platform}</span></span>
                  <input name={field} inputMode="url" defaultValue={url ?? ''} placeholder="https://" className={promoField} />
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ozora-cream">
                  <input type="checkbox" name={checkbox} defaultChecked={status === 'not_needed'} className="size-4 shrink-0 accent-ozora-turquoise" />
                  <span>{text.notNeeded}<span className="sr-only">: {platform}</span></span>
                </label>
              </section>
            );
          })}
          {links?.listings?.map((listing, index) => (
            <section key={`${listing.name}-${index}`} className={listingCard}>
              <h4 className="break-words font-bold text-ozora-cream max-md:[overflow-wrap:anywhere]">{listing.name}</h4>
              {listing.url ? <SocialExternalLink href={listing.url}>{text.open}<span className="sr-only">: {listing.name}</span></SocialExternalLink> : <p className="text-xs text-ozora-cream/70">{text.noUrl}</p>}
            </section>
          ))}
          <section className={promoCard}>
            <h4 className="flex items-center gap-2 font-bold text-ozora-cream"><Plus size={16} className="text-ozora-turquoise" aria-hidden="true" />{text.other}</h4>
            <label className="block space-y-1.5 text-sm text-ozora-cream">{text.name}<input name="listingName" placeholder="Skiddle" className={promoField} /></label>
            <label className="block space-y-1.5 text-sm text-ozora-cream">{text.url}<input name="listingUrl" placeholder="https://" inputMode="url" className={promoField} /></label>
          </section>
        </div>
      </section>
      <footer className="tn-form-actions flex flex-wrap items-center justify-end gap-2 max-md:grid max-md:grid-cols-1">
        <SocialFormNotice saved={text.saved} invalid={text.invalid} />
        <SocialSubmit tone="primary" pendingLabel={text.saving} className="w-full md:w-auto">{text.save}</SocialSubmit>
      </footer>
    </SocialForm>
  );
}

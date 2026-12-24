'use client';

import { CalendarRange, CirclePlus, Layers, Palette, UserPlus } from 'lucide-react';
import type { Production, SocialExtra, SocialExtraKind, SocialInvite, SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { socialFormAction } from '../social-actions';
import { compareSchedule } from '../social-board';
import { SocialEmpty, SocialPostCard, SocialSubmit, socialField, socialHero, socialPanel } from './SocialUI';

const copy = {
  en: {
    title: 'Social', generate: 'Generate plan', shell: 'Generate shell', sync: 'Sync lineup', extras: 'Extras', addExtra: 'Add extra', invite: 'Invite designer', email: 'Designer email', addPost: 'Add post', empty: 'No posts for this event yet.',
    eyebrow: 'Event campaign', subtitle: 'Build the posting plan and follow each brief through design and review.',
    posts: 'Campaign posts', start: 'Generate a plan above or add an individual post below.', startManual: 'Add an individual post below to start the campaign.',
    noExtras: 'No campaign extras yet.', noInvites: 'No designer invitations yet.', revoke: 'Revoke', revoked: 'Revoked',
    name: 'Post name', date: 'Scheduled date', extraName: 'Extra name', kind: 'Extra type',
    defaultDesigner: 'Default designer for standard posts', special: 'Aftermovies, TBT, artist calls and behind the scenes',
    defaultHint: 'Used when generating a plan or adding lineup posts. Leave blank to use FLN.', saveDefault: 'Save default',
  },
  pt: {
    title: 'Social', generate: 'Gerar plano', shell: 'Gerar estrutura', sync: 'Sincronizar lineup', extras: 'Extras', addExtra: 'Adicionar extra', invite: 'Convidar designer', email: 'E-mail do designer', addPost: 'Adicionar post', empty: 'Ainda não há posts neste evento.',
    eyebrow: 'Campanha do evento', subtitle: 'Cria o plano de publicações e acompanha cada brief durante o design e a revisão.',
    posts: 'Posts da campanha', start: 'Gera um plano acima ou adiciona um post abaixo.', startManual: 'Adiciona um post abaixo para começar a campanha.',
    noExtras: 'Ainda não há extras para a campanha.', noInvites: 'Ainda não há convites para designers.', revoke: 'Revogar', revoked: 'Revogado',
    name: 'Nome do post', date: 'Data agendada', extraName: 'Nome do extra', kind: 'Tipo de extra',
    defaultDesigner: 'Designer por defeito para posts padrão', special: 'Aftermovies, TBT, convocatórias e bastidores',
    defaultHint: 'Usado ao gerar um plano ou adicionar posts do lineup. Deixa em branco para usar FLN.', saveDefault: 'Guardar padrão',
  },
} as const;

const extraKinds = {
  decor: ['Decor', 'Decoração'], body_painting: ['Body painting', 'Pintura corporal'], vj: ['VJ', 'VJ'],
  shop: ['Shop', 'Loja'], audiovisual: ['Audiovisual', 'Audiovisual'], afterparty: ['Afterparty', 'Afterparty'],
  lot_change: ['Lot change', 'Mudança de lote'], custom: ['Custom', 'Personalizado'],
} satisfies Record<SocialExtraKind, [string, string]>;

const label = 'block min-w-0 space-y-1.5 text-sm font-semibold text-ozora-cream/85';

export function EventSocialPanel({
  partyId,
  production,
  posts,
  extras,
  invites,
  admin,
}: {
  partyId: string;
  production?: Pick<Production, 'id' | 'version' | 'socialDefaultDesigner'>;
  posts: SocialPost[];
  extras: SocialExtra[];
  invites: SocialInvite[];
  admin: boolean;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const productionId = production?.id;
  const returnTo = `/admin/events/${partyId}?part=social`;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-5">
      <header className={socialHero}>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise"><CalendarRange size={16} aria-hidden="true" />{text.eyebrow}</p>
        <h2 className="mt-2 font-display text-3xl font-bold text-ozora-cream">{text.title}</h2>
        <p className="mt-2 text-sm text-ozora-cream/75">{text.subtitle}</p>
        {admin && production ? (
          <>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <form action={socialFormAction} className="col-span-2"><input type="hidden" name="intent" value="generate" /><input type="hidden" name="productionId" value={productionId} /><input type="hidden" name="returnTo" value={returnTo} /><SocialSubmit tone="primary" className="w-full">{text.generate}</SocialSubmit></form>
              <form action={socialFormAction}><input type="hidden" name="intent" value="generate" /><input type="hidden" name="shellOnly" value="1" /><input type="hidden" name="productionId" value={productionId} /><input type="hidden" name="returnTo" value={returnTo} /><SocialSubmit className="w-full">{text.shell}</SocialSubmit></form>
              <form action={socialFormAction}><input type="hidden" name="intent" value="sync-lineup" /><input type="hidden" name="productionId" value={productionId} /><input type="hidden" name="returnTo" value={returnTo} /><SocialSubmit className="w-full">{text.sync}</SocialSubmit></form>
            </div>
            <div className="mt-5 border-t border-white/10 pt-4">
              <form key={production.version} action={socialFormAction} className="grid items-end gap-2 sm:max-w-lg sm:grid-cols-[minmax(0,1fr)_auto]">
                <input type="hidden" name="intent" value="save-default-designer" />
                <input type="hidden" name="productionId" value={production.id} />
                <input type="hidden" name="version" value={production.version} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <label className={label}>
                  <span className="flex items-center gap-2"><Palette size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />{text.defaultDesigner}</span>
                  <input name="designer" maxLength={80} defaultValue={production.socialDefaultDesigner ?? ''} placeholder="FLN" aria-describedby="event-default-designer-hint" className={socialField} />
                </label>
                <SocialSubmit>{text.saveDefault}</SocialSubmit>
              </form>
              <p id="event-default-designer-hint" className="mt-2 text-xs text-ozora-cream/70">{text.defaultHint}</p>
              <p className="mt-2 text-xs text-ozora-cream/75">{text.special}: <strong className="text-ozora-cream">Nóis</strong></p>
            </div>
          </>
        ) : null}
      </header>
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 font-display text-xl font-bold text-ozora-cream">{text.posts}<span className="rounded-lg bg-white/10 px-2 py-1 text-xs tabular-nums text-ozora-cream/80">{posts.length}</span></h3>
        {posts.length === 0 ? <SocialEmpty title={text.empty}>{admin ? (productionId ? text.start : text.startManual) : null}</SocialEmpty> : (
          <ul className="space-y-2">
            {[...posts].sort(compareSchedule).map((post) => <li key={post.id}><SocialPostCard post={post} today={today} showDate /></li>)}
          </ul>
        )}
      </section>
      {admin ? (
        <>
          <section className={socialPanel}>
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ozora-cream"><CirclePlus size={18} className="text-ozora-turquoise" aria-hidden="true" />{text.addPost}</h3>
            <form action={socialFormAction} className="mt-3 grid items-end gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
              <input type="hidden" name="intent" value="add-post" />
              <input type="hidden" name="partyId" value={partyId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <label className={label}>{text.name}<input name="name" className={socialField} /></label>
              <label className={label}>{text.date}<input type="date" name="scheduledOn" className={`${socialField} [color-scheme:dark]`} /></label>
              <SocialSubmit tone="primary">{text.addPost}</SocialSubmit>
            </form>
          </section>
          <section className={socialPanel}>
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ozora-cream"><Layers size={18} className="text-ozora-turquoise" aria-hidden="true" />{text.extras}</h3>
            {extras.length ? <ul className="mt-3 flex flex-wrap gap-2 text-sm text-ozora-cream/80">{extras.map((extra) => <li key={extra.id} className="max-w-full break-words rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">{extra.name}</li>)}</ul> : <p className="mt-2 text-sm text-ozora-cream/70">{text.noExtras}</p>}
            <form action={socialFormAction} className="mt-4 grid items-end gap-3 border-t border-white/10 pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
              <input type="hidden" name="intent" value="save-extra" />
              <input type="hidden" name="partyId" value={partyId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <label className={label}>{text.kind}
                <select name="kind" className={`${socialField} [color-scheme:dark]`}>
                  {Object.entries(extraKinds).map(([kind, names]) => <option key={kind} value={kind}>{names[language === 'pt' ? 1 : 0]}</option>)}
                </select>
              </label>
              <label className={label}>{text.extraName}<input name="name" className={socialField} /></label>
              <SocialSubmit>{text.addExtra}</SocialSubmit>
            </form>
          </section>
          <section className={socialPanel}>
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ozora-cream"><UserPlus size={18} className="text-ozora-turquoise" aria-hidden="true" />{text.invite}</h3>
            <form action={socialFormAction} className="mt-3 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <input type="hidden" name="intent" value="invite" />
              <input type="hidden" name="partyId" value={partyId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <label className={label}>{text.email}<input name="email" type="email" className={socialField} /></label>
              <SocialSubmit tone="turquoise">{text.invite}</SocialSubmit>
            </form>
            {invites.length ? <ul className="mt-4 space-y-2 text-sm text-ozora-cream/80">
              {invites.map((invite) => (
                <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="min-w-0">
                    <p className="break-all font-semibold">{invite.email}{invite.revoked ? ` · ${text.revoked}` : ''}</p>
                    <p className="mt-1 break-all text-xs text-ozora-cream/70">/account/register?invite={invite.token}</p>
                  </div>
                  {!invite.revoked ? (
                    <form action={socialFormAction}>
                      <input type="hidden" name="intent" value="revoke" />
                      <input type="hidden" name="inviteId" value={invite.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <SocialSubmit>{text.revoke}</SocialSubmit>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul> : <p className="mt-4 rounded-xl border border-dashed border-white/15 p-3 text-sm text-ozora-cream/70">{text.noInvites}</p>}
          </section>
        </>
      ) : null}
    </div>
  );
}

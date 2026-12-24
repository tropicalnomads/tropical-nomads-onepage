'use client';

import { ChevronDown, CirclePlus, Settings2, UserPlus } from 'lucide-react';
import { socialPostKinds, socialPostMedia, type Production, type SocialDesigner, type SocialExtra, type SocialExtraKind, type SocialInvite, type SocialPost } from 'tropical-nomads-shared';
import { SelectField } from '@web/components/ui/Select';
import { useLanguage } from '@web/i18n/provider';
import { socialFormAction } from '../social-actions';
import { DesignerSelect } from './DesignerSelect';
import { postKindLabel, postMediumLabel, SocialSubmit, socialAction, socialField, socialPanel } from './SocialUI';
import { SocialWorkspace } from './SocialWorkspace';

const copy = {
  en: {
    generate: 'Generate plan', shell: 'Generate shell', sync: 'Sync lineup', extras: 'Extras', addExtra: 'Add extra', invite: 'Invite designer', email: 'Designer email', addPost: 'Add post',
    settings: 'Campaign settings',
    noExtras: 'No campaign extras yet.', noInvites: 'No designer invitations yet.', revoke: 'Revoke', revoked: 'Revoked',
    name: 'Post name', date: 'Scheduled date', extraName: 'Extra name', kind: 'Extra type',
    format: 'Format', medium: 'Medium',
    defaultDesigner: 'Default designer',
    defaultHint: "Used for generated posts. Choose FLN, Júlio, Shivaion, Vinius, or Blazin'g. Names without an account stay disabled. Invite designers separately to give them event access.", saveDefault: 'Save default',
  },
  pt: {
    generate: 'Gerar plano', shell: 'Gerar estrutura', sync: 'Sincronizar lineup', extras: 'Extras', addExtra: 'Adicionar extra', invite: 'Convidar designer', email: 'E-mail do designer', addPost: 'Adicionar post',
    settings: 'Definições da campanha',
    noExtras: 'Ainda não há extras para a campanha.', noInvites: 'Ainda não há convites para designers.', revoke: 'Revogar', revoked: 'Revogado',
    name: 'Nome do post', date: 'Data agendada', extraName: 'Nome do extra', kind: 'Tipo de extra',
    format: 'Formato', medium: 'Meio',
    defaultDesigner: 'Designer por defeito',
    defaultHint: "Usado nos posts gerados. Escolhe FLN, Júlio, Shivaion, Vinius ou Blazin'g. Nomes sem conta ficam desativados. Convida os designers separadamente para lhes dar acesso ao evento.", saveDefault: 'Guardar padrão',
  },
} as const;

const extraKinds = {
  decor: ['Decor', 'Decoração'], body_painting: ['Body painting', 'Pintura corporal'], vj: ['VJ', 'VJ'],
  shop: ['Shop', 'Loja'], audiovisual: ['Audiovisual', 'Audiovisual'], afterparty: ['Afterparty', 'Afterparty'],
  lot_change: ['Lot change', 'Mudança de lote'], custom: ['Custom', 'Personalizado'],
} satisfies Record<SocialExtraKind, [string, string]>;

const label = 'block min-w-0 space-y-1.5 text-sm font-semibold text-ozora-cream/85';
const disclosure = `${socialAction} list-none cursor-pointer border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10 [&::-webkit-details-marker]:hidden`;

export function EventSocialPanel({
  partyId,
  eventDate,
  production,
  posts,
  extras,
  invites,
  designers,
  admin,
}: {
  partyId: string;
  eventDate: string;
  production?: Pick<Production, 'id' | 'version' | 'socialDefaultDesigner'>;
  posts: SocialPost[];
  extras: SocialExtra[];
  invites: SocialInvite[];
  designers: SocialDesigner[];
  admin: boolean;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const returnTo = `/admin/events/${partyId}?part=social`;
  return (
    <div className="space-y-5">
      <SocialWorkspace posts={posts} admin={admin} eventTitles={{}} campaignDate={eventDate} canGenerate={Boolean(production)}
        actions={admin ? (
          <div className="flex flex-wrap gap-2">
            {production ? (
              <form action={socialFormAction}>
                <input type="hidden" name="intent" value="generate" />
                <input type="hidden" name="productionId" value={production.id} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <SocialSubmit tone={posts.length ? 'secondary' : 'primary'}>{text.generate}</SocialSubmit>
              </form>
            ) : null}
            <details className="group/add">
              <summary className={disclosure}><CirclePlus size={16} aria-hidden="true" />{text.addPost}<ChevronDown size={14} aria-hidden="true" className="group-open/add:rotate-180" /></summary>
              <form action={socialFormAction} className={`${socialPanel} mt-2 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]`}>
                <input type="hidden" name="intent" value="add-post" />
                <input type="hidden" name="partyId" value={partyId} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <label className={label}>{text.name}<input name="name" required className={socialField} /></label>
                <label className={label}>{text.date}<input type="date" name="scheduledOn" required className={`${socialField} [color-scheme:dark]`} /></label>
                <label className={label}>{text.format}
                  <SelectField name="kind" defaultValue="feed" ariaLabel={text.format} options={socialPostKinds.map((kind) => ({ value: kind, label: postKindLabel(kind, language) }))} />
                </label>
                <label className={label}>{text.medium}
                  <SelectField name="medium" defaultValue="static" ariaLabel={text.medium} options={socialPostMedia.map((medium) => ({ value: medium, label: postMediumLabel(medium, language) }))} />
                </label>
                <SocialSubmit tone="primary">{text.addPost}</SocialSubmit>
              </form>
            </details>
          </div>
        ) : null}
      />
      {admin ? (
        <details className={`${socialPanel} group/settings`}>
          <summary className={`${disclosure} w-full justify-start border-transparent bg-transparent px-0 hover:bg-transparent`}><Settings2 size={17} className="text-ozora-turquoise" aria-hidden="true" />{text.settings}<ChevronDown size={16} className="ml-auto group-open/settings:rotate-180" aria-hidden="true" /></summary>
          {production ? (
            <section className="space-y-3 py-4">
              <form key={production.version} action={socialFormAction} className="grid items-start gap-2 sm:max-w-lg sm:grid-cols-[minmax(0,1fr)_auto]">
                <input type="hidden" name="intent" value="save-default-designer" />
                <input type="hidden" name="productionId" value={production.id} />
                <input type="hidden" name="version" value={production.version} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <DesignerSelect name="designer" label={text.defaultDesigner} selectedId={production.socialDefaultDesigner} designers={designers} />
                <SocialSubmit className="sm:mt-6">{text.saveDefault}</SocialSubmit>
              </form>
              <p className="text-xs text-ozora-cream/70">{text.defaultHint}</p>
              <div className="flex flex-wrap gap-2">
                <form action={socialFormAction}><input type="hidden" name="intent" value="generate" /><input type="hidden" name="shellOnly" value="1" /><input type="hidden" name="productionId" value={production.id} /><input type="hidden" name="returnTo" value={returnTo} /><SocialSubmit>{text.shell}</SocialSubmit></form>
                <form action={socialFormAction}><input type="hidden" name="intent" value="sync-lineup" /><input type="hidden" name="productionId" value={production.id} /><input type="hidden" name="returnTo" value={returnTo} /><SocialSubmit>{text.sync}</SocialSubmit></form>
              </div>
            </section>
          ) : null}
          <section className="border-t border-white/10 py-4">
            <h3 className="font-display text-lg font-bold text-ozora-cream">{text.extras}</h3>
            {extras.length ? <ul className="mt-3 flex flex-wrap gap-2 text-sm text-ozora-cream/80">{extras.map((extra) => <li key={extra.id} className="max-w-full break-words rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">{extra.name}</li>)}</ul> : <p className="mt-2 text-sm text-ozora-cream/70">{text.noExtras}</p>}
            <form action={socialFormAction} className="mt-4 grid items-end gap-3 border-t border-white/10 pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
              <input type="hidden" name="intent" value="save-extra" />
              <input type="hidden" name="partyId" value={partyId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <label className={label}>{text.kind}
                <SelectField
                  name="kind"
                  defaultValue="decor"
                  ariaLabel={text.kind}
                  options={Object.entries(extraKinds).map(([kind, names]) => ({ value: kind, label: names[language === 'pt' ? 1 : 0] }))}
                />
              </label>
              <label className={label}>{text.extraName}<input name="name" className={socialField} /></label>
              <SocialSubmit>{text.addExtra}</SocialSubmit>
            </form>
          </section>
          <section className="border-t border-white/10 pt-4">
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
        </details>
      ) : null}
    </div>
  );
}

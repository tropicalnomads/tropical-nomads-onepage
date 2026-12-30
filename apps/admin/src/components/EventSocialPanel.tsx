'use client';

import { ChevronDown, CirclePlus, Settings2, UserPlus } from 'lucide-react';
import { type Production, type SocialDesigner, type SocialExtra, type SocialExtraKind, type SocialInvite, type SocialPost } from 'tropical-nomads-shared';
import { SelectField } from '@web/components/ui/Select';
import { useLanguage } from '@web/i18n/provider';
import { DesignerSelect } from './DesignerSelect';
import { ExportPartySocialButton } from './ExportSocialPost';
import { postKindOptions, SocialForm, SocialFormNotice, SocialSubmit, socialAction, socialField, socialPanel } from './SocialUI';
import { SocialWorkspace } from './SocialWorkspace';

const copy = {
  en: {
    generate: 'Generate plan', shell: 'Generate shell', sync: 'Sync lineup', extras: 'Extras', addExtra: 'Add extra', invite: 'Invite designer', email: 'Designer email', addPost: 'Add post',
    settings: 'Campaign settings',
    noExtras: 'No campaign extras yet.', noInvites: 'No designer invitations yet.', revoke: 'Revoke', revoked: 'Revoked',
    name: 'Post name', date: 'Scheduled date', extraName: 'Extra name', kind: 'Extra type',
    format: 'Format',
    generating: 'Generating…', syncing: 'Syncing…', saving: 'Saving…', adding: 'Adding…', inviting: 'Inviting…', revoking: 'Revoking…',
    defaultDesigner: 'Default designer',
    defaultHint: "Used for generated posts. Choose FLN, Júlio, Shivaion, Vinius, or Blazin'g. Names without an account stay disabled. Invite designers separately to give them event access.", saveDefault: 'Save default',
  },
  pt: {
    generate: 'Gerar plano', shell: 'Gerar estrutura', sync: 'Sincronizar lineup', extras: 'Extras', addExtra: 'Adicionar extra', invite: 'Convidar designer', email: 'E-mail do designer', addPost: 'Adicionar post',
    settings: 'Definições da campanha',
    noExtras: 'Ainda não há extras para a campanha.', noInvites: 'Ainda não há convites para designers.', revoke: 'Revogar', revoked: 'Revogado',
    name: 'Nome do post', date: 'Data agendada', extraName: 'Nome do extra', kind: 'Tipo de extra',
    format: 'Formato',
    generating: 'A gerar…', syncing: 'A sincronizar…', saving: 'A guardar…', adding: 'A adicionar…', inviting: 'A convidar…', revoking: 'A revogar…',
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
const actionRow = 'flex flex-wrap gap-2 max-md:grid max-md:grid-cols-2';
const actionItem = 'min-w-0 max-md:[&>button]:w-full max-md:[&>button]:px-2 max-md:[&>button]:py-1 max-md:[&>button]:leading-tight';
const campaignField = `${socialField} min-w-0 max-w-full max-md:min-h-11 max-md:px-3`;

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
  return (
    <div className="min-w-0 space-y-5 max-md:space-y-3">
      <SocialWorkspace posts={posts} admin={admin} eventTitles={{}} campaignDate={eventDate} canGenerate={Boolean(production)}
        actions={admin ? (
          <div className={actionRow}>
            {production ? (
              <SocialForm className={`${actionItem} ${posts.length ? '' : 'max-md:col-span-full'}`}>
                <input type="hidden" name="intent" value="generate" />
                <input type="hidden" name="productionId" value={production.id} />
                <SocialSubmit pendingLabel={text.generating} tone={posts.length ? 'secondary' : 'primary'}>{text.generate}</SocialSubmit>
                <SocialFormNotice />
              </SocialForm>
            ) : null}
            {posts.length ? (
              <div className={`min-w-0 max-md:[&>a]:w-full max-md:[&>a]:px-2 ${production ? '' : 'max-md:col-span-full'}`}>
                <ExportPartySocialButton partyId={partyId} />
              </div>
            ) : null}
            <details className="group/add min-w-0 max-md:col-span-full">
              <summary className={`${disclosure} max-md:flex max-md:w-full`}><CirclePlus size={16} className="shrink-0" aria-hidden="true" />{text.addPost}<ChevronDown size={14} aria-hidden="true" className="shrink-0 group-open/add:rotate-180" /></summary>
              <SocialForm resetOnSave className={`${socialPanel} mt-2 grid grid-cols-1 items-end gap-3 max-md:p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]`}>
                <input type="hidden" name="intent" value="add-post" />
                <input type="hidden" name="partyId" value={partyId} />
                <label className={label}>{text.name}<input name="name" required className={campaignField} /></label>
                <label className={label}>{text.date}<input type="date" name="scheduledOn" required className={`${campaignField} [color-scheme:dark]`} /></label>
                <label className={label}>{text.format}
                  <SelectField name="kind" defaultValue="feed" ariaLabel={text.format} options={postKindOptions(language)} wrapOnMobile />
                </label>
                <SocialSubmit tone="primary" pendingLabel={text.adding}>{text.addPost}</SocialSubmit>
                <SocialFormNotice />
              </SocialForm>
            </details>
          </div>
        ) : null}
      />
      {admin ? (
        <details className={`${socialPanel} group/settings max-md:px-3 max-md:py-1`}>
          <summary className={`${disclosure} w-full justify-start border-transparent bg-transparent px-0 text-left hover:bg-transparent`}><Settings2 size={17} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />{text.settings}<ChevronDown size={16} className="ml-auto shrink-0 group-open/settings:rotate-180" aria-hidden="true" /></summary>
          {production ? (
            <section className="space-y-3 py-4">
              <SocialForm revision={production.version} className="grid grid-cols-1 items-start gap-2 sm:max-w-lg sm:grid-cols-[minmax(0,1fr)_auto]">
                <input type="hidden" name="intent" value="save-default-designer" />
                <input type="hidden" name="productionId" value={production.id} />
                <input type="hidden" name="version" value={production.version} />
                <DesignerSelect key={production.socialDefaultDesigner ?? ''} name="designer" label={text.defaultDesigner} selectedId={production.socialDefaultDesigner} designers={designers} wrapOnMobile />
                <SocialSubmit className="sm:mt-6" pendingLabel={text.saving}>{text.saveDefault}</SocialSubmit>
                <SocialFormNotice />
              </SocialForm>
              <p className="text-xs text-ozora-cream/70">{text.defaultHint}</p>
              <div className={actionRow}>
                <SocialForm className={actionItem}><input type="hidden" name="intent" value="generate" /><input type="hidden" name="shellOnly" value="1" /><input type="hidden" name="productionId" value={production.id} /><SocialSubmit pendingLabel={text.generating}>{text.shell}</SocialSubmit><SocialFormNotice /></SocialForm>
                <SocialForm className={actionItem}><input type="hidden" name="intent" value="sync-lineup" /><input type="hidden" name="productionId" value={production.id} /><SocialSubmit pendingLabel={text.syncing}>{text.sync}</SocialSubmit><SocialFormNotice /></SocialForm>
              </div>
            </section>
          ) : null}
          <section className="border-t border-white/10 py-4">
            <h3 className="font-display text-lg font-bold text-ozora-cream">{text.extras}</h3>
            {extras.length ? <ul className="mt-3 flex flex-wrap gap-2 text-sm text-ozora-cream/80">{extras.map((extra) => <li key={extra.id} className="max-w-full break-words rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">{extra.name}</li>)}</ul> : <p className="mt-2 text-sm text-ozora-cream/70">{text.noExtras}</p>}
            <SocialForm resetOnSave className="mt-4 grid grid-cols-1 items-end gap-3 border-t border-white/10 pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
              <input type="hidden" name="intent" value="save-extra" />
              <input type="hidden" name="partyId" value={partyId} />
              <label className={label}>{text.kind}
                <SelectField
                  name="kind"
                  defaultValue="decor"
                  ariaLabel={text.kind}
                  options={Object.entries(extraKinds).map(([kind, names]) => ({ value: kind, label: names[language === 'pt' ? 1 : 0] }))}
                  wrapOnMobile
                />
              </label>
              <label className={label}>{text.extraName}<input name="name" className={campaignField} /></label>
              <SocialSubmit pendingLabel={text.adding}>{text.addExtra}</SocialSubmit>
              <SocialFormNotice />
            </SocialForm>
          </section>
          <section className="border-t border-white/10 pt-4">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ozora-cream"><UserPlus size={18} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />{text.invite}</h3>
            <SocialForm resetOnSave className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <input type="hidden" name="intent" value="invite" />
              <input type="hidden" name="partyId" value={partyId} />
              <label className={label}>{text.email}<input name="email" type="email" className={campaignField} /></label>
              <SocialSubmit tone="turquoise" pendingLabel={text.inviting}>{text.invite}</SocialSubmit>
              <SocialFormNotice />
            </SocialForm>
            {invites.length ? <ul className="mt-4 space-y-2 text-sm text-ozora-cream/80">
              {invites.map((invite) => (
                <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3 max-md:grid max-md:grid-cols-1 max-md:p-2">
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="font-semibold">{invite.email}{invite.revoked ? ` · ${text.revoked}` : ''}</p>
                    <p className="mt-1 text-xs text-ozora-cream/70">/account/register?invite={invite.token}</p>
                  </div>
                  {!invite.revoked ? (
                    <SocialForm className="min-w-0 max-md:[&>button]:w-full">
                      <input type="hidden" name="intent" value="revoke" />
                      <input type="hidden" name="inviteId" value={invite.id} />
                      <SocialSubmit pendingLabel={text.revoking}>{text.revoke}</SocialSubmit>
                      <SocialFormNotice />
                    </SocialForm>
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

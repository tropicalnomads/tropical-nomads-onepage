'use client';

import { ChevronDown, Settings2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { socialAccountHandle, socialPostKinds, socialPostMedia, socialPostTypes, socialPostingAccounts, type SocialDesigner, type SocialPost } from 'tropical-nomads-shared';
import { SelectField } from '@web/components/ui/Select';
import { useLanguage } from '@web/i18n/provider';
import { DesignerSelect } from './DesignerSelect';
import { MultiSelectField } from './MultiSelectField';
import { postKindLabel, postMediumLabel, postTypeLabel, socialField, socialFocus } from './SocialUI';

const copy = {
  en: {
    title: 'Post title', date: 'Publish date', hour: 'Time', designer: 'Designer',
    settings: 'Post settings', settingsHint: 'Format, deadlines, and accounts',
    format: 'Format', medium: 'Medium', type: 'Category', timezone: 'Timezone',
    artDue: 'Artwork due', reviewDue: 'Review due', designerLabel: 'Custom designer label',
    accounts: 'Posting account', collab: 'Collab accounts', brand: 'Brand',
    chooseAccount: 'Choose an account',
    chooseCollab: 'Choose collab accounts',
    tropicalNomads: 'Tropical Nomads', bookings: 'Tropical Nomads Bookings', psyGroove: 'Psy Groove',
    winner: 'Raffle winner', tbt: 'TBT photo folder',
    extras: 'Caption extras', captionAlt: 'Second-language caption', track: 'Suggested track',
  },
  pt: {
    title: 'Título do post', date: 'Data de publicação', hour: 'Hora', designer: 'Designer',
    settings: 'Definições do post', settingsHint: 'Formato, prazos e contas',
    format: 'Formato', medium: 'Meio', type: 'Categoria', timezone: 'Fuso horário',
    artDue: 'Prazo da arte', reviewDue: 'Prazo da revisão', designerLabel: 'Etiqueta personalizada do designer',
    accounts: 'Conta de publicação', collab: 'Contas em colaboração', brand: 'Marca',
    chooseAccount: 'Escolhe uma conta',
    chooseCollab: 'Escolhe as contas em colaboração',
    tropicalNomads: 'Tropical Nomads', bookings: 'Tropical Nomads Bookings', psyGroove: 'Psy Groove',
    winner: 'Vencedor do sorteio', tbt: 'Pasta de fotos TBT',
    extras: 'Opções da legenda', captionAlt: 'Legenda noutro idioma', track: 'Faixa sugerida',
  },
} as const;

const fieldLabel = 'block min-w-0 space-y-1.5 text-sm font-semibold text-ozora-cream/85';
const dateField = `${socialField} [color-scheme:dark]`;
const timezones = ['Europe/Dublin', 'Europe/London', 'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Athens', 'America/Sao_Paulo'] as const;

export function PostBriefFields({ post, designers, admin, children }: {
  post: SocialPost; designers: readonly SocialDesigner[]; admin: boolean; children: ReactNode;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const [type, setType] = useState(post.type);
  const designerAssigned = designers.some((designer) => designer.id === post.designerUserId);
  const currentAccount = post.accounts[0] ?? '';
  const selectedAccount = socialAccountHandle(currentAccount);
  const knownAccount = socialPostingAccounts.some((account) => account.handle === selectedAccount);
  const selectedCollabs = post.collabAccounts.map((account) => socialAccountHandle(account)).filter((account) => account !== '');
  const extraCollabs = selectedCollabs.filter((account) => !socialPostingAccounts.some((option) => option.handle === account));
  const accountLabels = {
    [socialPostingAccounts[0].handle]: text.tropicalNomads,
    [socialPostingAccounts[1].handle]: text.bookings,
    [socialPostingAccounts[2].handle]: text.psyGroove,
  };
  return (
    <>
      {admin ? (
        <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-3 sm:p-4">
          <label className={fieldLabel}>{text.title}<input name="name" required defaultValue={post.name} className={socialField} /></label>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,0.75fr)_minmax(0,1fr)]">
            <label className={fieldLabel}>{text.date}<input type="date" name="scheduledOn" required defaultValue={post.scheduledOn} className={dateField} /></label>
            <label className={fieldLabel}>{text.hour}<input name="hour" required defaultValue={post.hour} className={socialField} /></label>
            <DesignerSelect name="designerUserId" label={text.designer} selectedId={post.designerUserId} designers={designers} retainedLabel={post.designer} showRetainedHint={false} />
          </div>
        </div>
      ) : null}
      {children}
      <BriefDisclosure title={text.extras}>
        <label className={fieldLabel}>{text.captionAlt}<textarea name="captionAlt" defaultValue={post.captionAlt ?? ''} rows={4} className={`${socialField} resize-y leading-relaxed`} /></label>
        <label className={fieldLabel}>{text.track}<input name="track" defaultValue={post.track ?? ''} className={socialField} /></label>
      </BriefDisclosure>
      {admin ? (
        <BriefDisclosure title={text.settings} hint={text.settingsHint} showIcon>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={fieldLabel}>{text.format}
              <SelectField name="kind" defaultValue={post.kind} ariaLabel={text.format} options={socialPostKinds.map((value) => ({ value, label: postKindLabel(value, language) }))} />
            </label>
            <label className={fieldLabel}>{text.medium}
              <SelectField name="medium" defaultValue={post.medium} ariaLabel={text.medium} options={socialPostMedia.map((value) => ({ value, label: postMediumLabel(value, language) }))} />
            </label>
            <label className={fieldLabel}>{text.type}
              <SelectField name="type" value={type} onChange={(value) => setType(socialPostTypes.find((option) => option === value) ?? post.type)} ariaLabel={text.type} options={socialPostTypes.map((value) => ({ value, label: postTypeLabel(value, language) }))} />
            </label>
            {type === 'raffle_result' || type === 'raffle' || post.raffleWinner ? <label className={`${fieldLabel} sm:col-span-3`}>{text.winner}<input name="raffleWinner" defaultValue={post.raffleWinner ?? ''} className={socialField} /></label> : null}
            {type === 'tbt' || post.tbtPhotoFolder ? <label className={`${fieldLabel} sm:col-span-3`}>{text.tbt}<input name="tbtPhotoFolder" defaultValue={post.tbtPhotoFolder ?? ''} className={socialField} /></label> : null}
          </div>
          <div className="grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-3">
            <label className={fieldLabel}>{text.timezone}
              <SelectField name="timezone" defaultValue={post.timezone} ariaLabel={text.timezone} options={[...new Set([post.timezone, ...timezones])].map((value) => ({ value, label: value }))} />
            </label>
            <label className={fieldLabel}>{text.artDue}<input type="date" name="artDueOn" required defaultValue={post.artDueOn} className={dateField} /></label>
            <label className={fieldLabel}>{text.reviewDue}<input type="date" name="reviewDueOn" required defaultValue={post.reviewDueOn} className={dateField} /></label>
          </div>
          <div className="grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
            <label className={fieldLabel}>{text.brand}<input name="brand" required defaultValue={post.brand} className={socialField} /></label>
            {!designerAssigned ? <label className={fieldLabel}>{text.designerLabel}<input name="designer" defaultValue={post.designer} className={socialField} /></label> : null}
            <label className={fieldLabel}>{text.accounts}
              <SelectField
                name="accounts"
                defaultValue={knownAccount ? selectedAccount : currentAccount}
                ariaLabel={text.accounts}
                placeholder={text.chooseAccount}
                options={[
                  ...socialPostingAccounts.map((account) => ({
                    value: account.handle,
                    label: accountLabels[account.handle] ?? account.handle,
                    description: account.handle,
                  })),
                  ...(!knownAccount && currentAccount ? [{ value: currentAccount, label: currentAccount }] : []),
                ]}
              />
            </label>
            <label className={fieldLabel}>{text.collab}
              <MultiSelectField
                name="collabAccounts"
                defaultValue={selectedCollabs}
                ariaLabel={text.collab}
                placeholder={text.chooseCollab}
                options={[
                  ...socialPostingAccounts.map((account) => ({
                    value: account.handle,
                    label: accountLabels[account.handle] ?? account.handle,
                    description: account.handle,
                  })),
                  ...extraCollabs.map((account) => ({ value: account, label: account })),
                ]}
              />
            </label>
          </div>
        </BriefDisclosure>
      ) : null}
    </>
  );
}

function BriefDisclosure({ title, hint, showIcon, children }: { title: string; hint?: string; showIcon?: boolean; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-white/10 bg-white/5">
      <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm text-ozora-cream hover:bg-white/5 [&::-webkit-details-marker]:hidden ${socialFocus}`}>
        {showIcon ? <Settings2 size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" /> : null}
        <span className="min-w-0 flex-1">
          <span className="font-bold">{title}</span>
          {hint ? <span className="ml-2 hidden text-xs text-ozora-cream/65 sm:inline">{hint}</span> : null}
        </span>
        <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 border-t border-white/10 p-3 sm:p-4">{children}</div>
    </details>
  );
}

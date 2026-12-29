'use client';

import { ChevronDown, Settings2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { generalSocialPartyId, socialAccountHandle, socialPostTypes, socialPostingAccounts, type SocialDesigner, type SocialPost } from 'tropical-nomads-shared';
import { SelectField } from '@web/components/ui/Select';
import { useLanguage } from '@web/i18n/provider';
import { DesignerSelect } from './DesignerSelect';
import { MultiSelectField } from './MultiSelectField';
import styles from './PostBrief.module.css';
import { postKindOptions, postTypeOptions, socialField, socialFocus } from './SocialUI';

const copy = {
  en: {
    title: 'Post title', date: 'Publish date', hour: 'Time', designer: 'Designer', party: 'Party', general: 'General · no party',
    upcoming: 'Upcoming', past: 'Past', search: 'Search parties',
    settings: 'Post settings', settingsHint: 'Format, deadlines, and accounts',
    format: 'Format', type: 'Category', timezone: 'Timezone',
    artDue: 'Artwork due', reviewDue: 'Review due',
    accounts: 'Posting account', collab: 'Collab accounts',
    chooseAccount: 'Choose an account',
    chooseCollab: 'Choose collab accounts',
    tropicalNomads: 'Tropical Nomads', bookings: 'Tropical Nomads Bookings', psyGroove: 'Psy Groove',
    winner: 'Raffle winner', tbt: 'TBT photo folder',
    extras: 'Description extras', captionAlt: 'Second-language description', track: 'Suggested track',
  },
  pt: {
    title: 'Título do post', date: 'Data de publicação', hour: 'Hora', designer: 'Designer', party: 'Festa', general: 'Geral · sem festa',
    upcoming: 'Próximas', past: 'Passadas', search: 'Procurar festas',
    settings: 'Definições do post', settingsHint: 'Formato, prazos e contas',
    format: 'Formato', type: 'Categoria', timezone: 'Fuso horário',
    artDue: 'Prazo da arte', reviewDue: 'Prazo da revisão',
    accounts: 'Conta de publicação', collab: 'Contas em colaboração',
    chooseAccount: 'Escolhe uma conta',
    chooseCollab: 'Escolhe as contas em colaboração',
    tropicalNomads: 'Tropical Nomads', bookings: 'Tropical Nomads Bookings', psyGroove: 'Psy Groove',
    winner: 'Vencedor do sorteio', tbt: 'Pasta de fotos TBT',
    extras: 'Opções da descrição', captionAlt: 'Descrição noutro idioma', track: 'Faixa sugerida',
  },
} as const;

const fieldLabel = 'block min-w-0 space-y-1 text-sm font-semibold text-ozora-cream/85 sm:space-y-1.5';
const briefField = `${socialField} block min-h-11 min-w-0 max-sm:px-2.5 max-sm:py-2`;
const dateField = `${briefField} ${styles.date} [color-scheme:dark] max-sm:h-11`;
const timezones = ['Europe/Dublin', 'Europe/London', 'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Athens', 'America/Sao_Paulo'] as const;

export function PostBriefFields({ post, designers, admin, parties = [], today, children }: {
  post: SocialPost; designers: readonly SocialDesigner[]; admin: boolean;
  parties?: readonly { id: string; title: string; date: string }[]; today?: string; children: ReactNode;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const [type, setType] = useState(post.type);
  const day = today ?? new Date().toISOString().slice(0, 10);
  const partyOptions = [...parties].sort((a, b) => Number(b.date >= day) - Number(a.date >= day) ||
    (a.date >= day ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)) || a.title.localeCompare(b.title));
  const knownParty = post.partyId === generalSocialPartyId || partyOptions.some((party) => party.id === post.partyId);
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
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/5 p-2.5 sm:space-y-3 sm:p-4">
          <label className={fieldLabel}>{text.title}<input name="name" required defaultValue={post.name} className={briefField} /></label>
          <label className={fieldLabel}>{text.party}
            <SelectField name="partyId" defaultValue={knownParty ? post.partyId : generalSocialPartyId} ariaLabel={text.party} searchable searchPlaceholder={text.search}
              options={[
                { value: generalSocialPartyId, label: text.general },
                ...(!knownParty ? [{ value: post.partyId, label: post.partyId }] : []),
                ...partyOptions.map((party) => ({
                  value: party.id, label: party.title, description: party.date,
                  group: party.date >= day ? text.upcoming : text.past,
                })),
              ]} />
          </label>
          <div className="grid grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] gap-x-2 gap-y-2.5 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,0.75fr)_minmax(0,1fr)] sm:gap-3">
            <label className={`${fieldLabel} flex flex-col justify-end`}><span>{text.date}</span><input type="date" name="scheduledOn" required defaultValue={post.scheduledOn} className={dateField} /></label>
            <label className={`${fieldLabel} flex flex-col justify-end`}><span>{text.hour}</span><input name="hour" required defaultValue={post.hour} className={`${briefField} max-sm:h-11`} /></label>
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <DesignerSelect name="designerUserId" label={text.designer} selectedId={post.designerUserId} designers={designers} retainedLabel={post.designer} showRetainedHint={false} />
            </div>
          </div>
        </div>
      ) : null}
      {children}
      <BriefDisclosure title={text.extras}>
        <label className={fieldLabel}>{text.captionAlt}<textarea name="captionAlt" defaultValue={post.captionAlt ?? ''} rows={4} className={`${briefField} resize-y leading-relaxed`} /></label>
        <label className={fieldLabel}>{text.track}<input name="track" defaultValue={post.track ?? ''} className={briefField} /></label>
      </BriefDisclosure>
      {admin ? (
        <BriefDisclosure title={text.settings} hint={text.settingsHint} showIcon open>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <label className={fieldLabel}>{text.format}
              <SelectField name="kind" defaultValue={post.kind} ariaLabel={text.format} options={postKindOptions(language)} />
            </label>
            <label className={fieldLabel}>{text.type}
              <SelectField name="type" value={type} onChange={(value) => setType(socialPostTypes.find((option) => option === value) ?? post.type)} ariaLabel={text.type} options={postTypeOptions(language)} />
            </label>
            {type === 'raffle_result' || type === 'raffle' || post.raffleWinner ? <label className={`${fieldLabel} col-span-2`}>{text.winner}<input name="raffleWinner" defaultValue={post.raffleWinner ?? ''} className={briefField} /></label> : null}
            {type === 'tbt' || post.tbtPhotoFolder ? <label className={`${fieldLabel} col-span-2`}>{text.tbt}<input name="tbtPhotoFolder" defaultValue={post.tbtPhotoFolder ?? ''} className={briefField} /></label> : null}
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5 sm:grid-cols-3 sm:gap-3 sm:pt-3">
            <label className={`${fieldLabel} col-span-2 sm:col-span-1`}>{text.timezone}
              <SelectField name="timezone" defaultValue={post.timezone} ariaLabel={text.timezone} options={[...new Set([post.timezone, ...timezones])].map((value) => ({ value, label: value }))} />
            </label>
            <label className={`${fieldLabel} flex flex-col justify-end`}><span>{text.artDue}</span><input type="date" name="artDueOn" required defaultValue={post.artDueOn} className={dateField} /></label>
            <label className={`${fieldLabel} flex flex-col justify-end`}><span>{text.reviewDue}</span><input type="date" name="reviewDueOn" required defaultValue={post.reviewDueOn} className={dateField} /></label>
          </div>
          <div className="grid gap-2 border-t border-white/10 pt-2.5 sm:grid-cols-2 sm:gap-3 sm:pt-3">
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

function BriefDisclosure({ title, hint, showIcon, open, children }: { title: string; hint?: string; showIcon?: boolean; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-xl border border-white/10 bg-white/5">
      <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-ozora-cream hover:bg-white/5 sm:px-3 [&::-webkit-details-marker]:hidden ${socialFocus}`}>
        {showIcon ? <Settings2 size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" /> : null}
        <span className="min-w-0 flex-1">
          <span className="font-bold">{title}</span>
          {hint ? <span className="ml-2 hidden text-xs text-ozora-cream/65 sm:inline">{hint}</span> : null}
        </span>
        <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-2.5 border-t border-white/10 p-2.5 sm:space-y-3 sm:p-4">{children}</div>
    </details>
  );
}

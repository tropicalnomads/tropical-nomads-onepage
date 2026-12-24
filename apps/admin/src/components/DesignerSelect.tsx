'use client';

import { useId } from 'react';
import type { SocialDesigner } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { socialField } from './SocialUI';

export function DesignerSelect({ label, name, designers, selectedId }: {
  label: string;
  name: string;
  designers: readonly SocialDesigner[];
  selectedId?: string | undefined;
}) {
  const { language } = useLanguage();
  const pt = language === 'pt';
  const id = useId();
  const hint = `${id}-hint`;
  const selected = designers.some((designer) => designer.id === selectedId) ? selectedId : '';
  return (
    <div className="min-w-0 space-y-1.5 text-sm text-ozora-cream/85">
      <label htmlFor={id} className="block font-semibold">{label}</label>
      <select id={id} name={name} defaultValue={selected} aria-describedby={designers.length ? undefined : hint}
        className={`${socialField} [color-scheme:dark]`}>
        <option value="">{pt ? 'Sem designer' : 'Unassigned'}</option>
        {designers.map((designer) => <option key={designer.id} value={designer.id}>{designer.name}</option>)}
      </select>
      {!designers.length ? <span id={hint} className="block text-xs font-normal text-ozora-cream/70">{pt ? 'Ainda não há contas de designer ativas.' : 'No active designer accounts yet.'}</span> : null}
    </div>
  );
}

'use client';

import { useId } from 'react';
import type { SocialDesigner } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { SelectField } from '@web/components/ui/Select';

export function DesignerSelect({ label, name, designers, selectedId, retainedLabel, showRetainedHint = true }: {
  label: string;
  name: string;
  designers: readonly SocialDesigner[];
  selectedId?: string | undefined;
  retainedLabel?: string | undefined;
  showRetainedHint?: boolean;
}) {
  const { language } = useLanguage();
  const pt = language === 'pt';
  const id = useId();
  const hint = `${id}-hint`;
  const selected = designers.some((designer) => designer.id === selectedId) ? selectedId ?? '' : '';
  const kept = !selected && retainedLabel?.trim() ? retainedLabel.trim() : '';
  return (
    <div className="min-w-0 space-y-1.5 text-sm text-ozora-cream/85">
      <label htmlFor={id} className="block font-semibold">{label}</label>
      <SelectField
        id={id}
        name={name}
        defaultValue={selected}
        ariaLabel={label}
        options={[
          { value: '', label: kept || (pt ? 'Sem designer' : 'Unassigned') },
          ...designers.map((designer) => ({ value: designer.id, label: designer.name })),
        ]}
      />
      {kept && showRetainedHint ? <span id={hint} className="block text-xs font-normal text-ozora-cream/70">{pt ? `Etiqueta atual: ${kept}` : `Current label: ${kept}`}</span> : null}
      {!designers.length ? <span className="block text-xs font-normal text-ozora-cream/70">{pt ? 'Ainda não há contas de admin ou designer ativas.' : 'No active admin or designer accounts yet.'}</span> : null}
    </div>
  );
}

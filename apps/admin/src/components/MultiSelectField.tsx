'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { socialFocus } from './SocialUI';

export function MultiSelectField({ name, defaultValue, options, ariaLabel, placeholder }: {
  name: string;
  defaultValue: readonly string[];
  options: readonly { value: string; label: string; description?: string }[];
  ariaLabel: string;
  placeholder: string;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(() => [...defaultValue]);
  const labels = options.filter((option) => selected.includes(option.value)).map((option) => option.label);
  const shown = labels.join(', ') || placeholder;

  useEffect(() => {
    if (!open) {
      return;
    }
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  function toggle(value: string) {
    setSelected((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  }

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${ariaLabel}, ${shown}`}
        onClick={() => setOpen((current) => !current)}
        className={`tn-select flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-sm ${socialFocus}`}
      >
        <span className={`min-w-0 flex-1 truncate font-medium ${labels.length ? 'text-ozora-cream' : 'text-ozora-cream/40'}`}>{shown}</span>
        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 ${open ? 'rotate-180 text-ozora-yellow' : 'text-ozora-cream/70'}`} />
      </button>
      <input type="hidden" name={name} value={selected.join(', ')} />
      {open ? (
        <div role="listbox" aria-multiselectable="true" aria-labelledby={id} className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-white/15 bg-ozora-navy p-1 shadow-lg">
          {options.map((option) => {
            const checked = selected.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={checked}
                onClick={() => toggle(option.value)}
                className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${checked ? 'bg-ozora-yellow/10 font-semibold text-ozora-yellow' : 'text-ozora-cream/90 hover:bg-white/10'}`}
              >
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.description ? <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-ozora-cream/75">{option.description}</span> : null}
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">{checked ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : null}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

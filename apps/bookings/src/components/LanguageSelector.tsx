import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import type { Language } from '@/i18n/translations';
import type { JSX, SVGProps } from 'react';
import { BrFlag, GbFlag } from '@/components/flags';

const options: Array<{ value: Language; label: string; Flag: (props: SVGProps<SVGSVGElement>) => JSX.Element }> = [
  { value: 'en', label: 'EN', Flag: GbFlag },
  { value: 'pt', label: 'PT', Flag: BrFlag },
];

export function LanguageSelector() {
  const { language, setLanguage, t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const activeOption = useMemo(
    () => options.find((option) => option.value === language) ?? options[0],
    [language],
  );

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={t.switchLanguageTo(activeOption.label)}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-bold text-ozora-cream sm:hidden"
      >
        <activeOption.Flag aria-hidden className="h-3.5 w-5 rounded-sm shadow-sm" />
        <span>{activeOption.label}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-[80] mt-1.5 w-28 rounded-xl border border-white/10 bg-ozora-navy/95 p-1.5 shadow-2xl backdrop-blur sm:hidden">
          {options.map((option) => {
            const active = option.value === language;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setLanguage(option.value);
                  setOpen(false);
                }}
                className={`mb-1 inline-flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[11px] font-bold transition last:mb-0 ${
                  active
                    ? 'bg-ozora-yellow text-ozora-ink'
                    : 'text-ozora-cream/80 hover:bg-white/10 hover:text-ozora-cream'
                }`}
                aria-pressed={active}
                aria-label={t.switchLanguageTo(option.label)}
              >
                <option.Flag aria-hidden className="h-3.5 w-5 rounded-sm shadow-sm" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/5 p-1 sm:inline-flex">
        {options.map((option) => {
          const active = option.value === language;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setLanguage(option.value)}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold transition ${
                active
                  ? 'bg-ozora-yellow text-ozora-ink'
                  : 'text-ozora-cream/80 hover:bg-white/10 hover:text-ozora-cream'
              }`}
              aria-pressed={active}
              aria-label={t.switchLanguageTo(option.label)}
            >
              <option.Flag aria-hidden className="h-3.5 w-5 rounded-sm shadow-sm" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

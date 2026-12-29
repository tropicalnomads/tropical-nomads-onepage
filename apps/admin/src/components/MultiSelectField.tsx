'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { socialFocus } from './SocialUI';

interface MenuBox {
  left: number;
  width: number;
  maxHeight: number;
  opensUp: boolean;
  top: number;
  bottom: number;
}

export function MultiSelectField({ name, defaultValue, options, ariaLabel, placeholder }: {
  name: string;
  defaultValue: readonly string[];
  options: readonly { value: string; label: string; description?: string }[];
  ariaLabel: string;
  placeholder: string;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(() => [...defaultValue]);
  const [menuBox, setMenuBox] = useState<MenuBox | null>(null);
  const [menuHost, setMenuHost] = useState<Element | null>(null);
  const labels = options.filter((option) => selected.includes(option.value)).map((option) => option.label);
  const shown = labels.join(', ') || placeholder;

  useEffect(() => {
    if (!open) {
      setMenuBox(null);
      setMenuHost(null);
      return;
    }
    const root = rootRef.current;
    if (!root) return;
    setMenuHost(root.closest('dialog') ?? document.body);

    const measure = (): void => {
      const rect = root.getBoundingClientRect();
      const gap = 8;
      const saveBar = root.closest('form')?.querySelector('.tn-form-actions');
      const stickySaveTop = saveBar && getComputedStyle(saveBar).position === 'sticky' ? saveBar.getBoundingClientRect().top : window.innerHeight;
      const floor = Math.min(window.innerHeight, stickySaveTop);
      const spaceBelow = floor - rect.bottom - gap;
      const spaceAbove = rect.top - gap;
      const opensUp = spaceBelow < 160 && spaceAbove > spaceBelow;
      const available = opensUp ? spaceAbove : spaceBelow;
      const width = Math.min(Math.max(rect.width, 224), window.innerWidth - 2 * gap);
      setMenuBox({
        left: Math.max(gap, Math.min(rect.left, window.innerWidth - width - gap)),
        width,
        maxHeight: Math.min(240, Math.max(available, 0)),
        opensUp,
        top: rect.bottom + gap,
        bottom: window.innerHeight - rect.top + gap,
      });
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (root.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      measure();
    };

    measure();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  function toggle(value: string) {
    setSelected((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  }

  const menu = open && menuBox && menuHost ? createPortal(
    <div
      ref={menuRef}
      role="listbox"
      aria-multiselectable="true"
      aria-labelledby={id}
      className="fixed z-50 max-h-60 overflow-auto rounded-xl border border-white/15 bg-ozora-navy p-1 shadow-lg"
      style={{
        left: menuBox.left,
        width: menuBox.width,
        maxHeight: menuBox.maxHeight,
        ...(menuBox.opensUp ? { bottom: menuBox.bottom } : { top: menuBox.top }),
      }}
    >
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
    </div>,
    menuHost,
  ) : null;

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
      {menu}
    </div>
  );
}

'use client';

import { Check, ChevronDown, Search } from 'lucide-react';
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  group?: string;
  keywords?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

interface SelectFieldProps {
  name?: string;
  value?: string;
  defaultValue?: string;
  options: readonly SelectOption[];
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  ariaLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
  density?: 'default' | 'compact';
  wrapOnMobile?: boolean;
}

interface MenuBox {
  left: number;
  width: number;
  maxHeight: number;
  opensUp: boolean;
  top: number;
  bottom: number;
}

function firstEnabled(options: readonly SelectOption[], fromEnd = false): number {
  const start = fromEnd ? options.length - 1 : 0;
  const step = fromEnd ? -1 : 1;
  for (let index = start; index >= 0 && index < options.length; index += step) {
    if (options[index]?.disabled !== true) {
      return index;
    }
  }
  return -1;
}

function stepEnabled(options: readonly SelectOption[], start: number, direction: 1 | -1): number {
  if (options.length === 0) {
    return -1;
  }
  for (let step = 1; step <= options.length; step += 1) {
    const raw = (start + direction * step) % options.length;
    const index = raw < 0 ? raw + options.length : raw;
    if (options[index]?.disabled !== true) {
      return index;
    }
  }
  return start;
}

function filterOptions(options: readonly SelectOption[], query: string): readonly SelectOption[] {
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const needle = normalize(query.trim());
  if (needle === '') {
    return options;
  }
  return options.filter(
    (option) =>
      normalize(option.label).includes(needle) ||
      normalize(option.value).includes(needle) ||
      normalize(option.keywords ?? '').includes(needle),
  );
}

function matchOption(options: readonly SelectOption[], query: string, start: number): number {
  for (let step = 1; step <= options.length; step += 1) {
    const raw = (start + step) % options.length;
    const index = raw < 0 ? raw + options.length : raw;
    const option = options[index];
    if (option && option.disabled !== true && option.label.toLowerCase().startsWith(query)) {
      return index;
    }
  }
  return -1;
}

function optionClass(selected: boolean, active: boolean, disabled: boolean): string {
  if (disabled) {
    return 'cursor-not-allowed text-ozora-cream/30';
  }
  if (active) {
    return selected ? 'cursor-pointer bg-ozora-yellow/20 font-semibold text-ozora-yellow' : 'cursor-pointer bg-white/10 text-ozora-cream';
  }
  return selected ? 'cursor-pointer bg-ozora-yellow/10 font-semibold text-ozora-yellow' : 'cursor-pointer text-ozora-cream/90 hover:bg-white/10';
}

export function SelectField({
  name,
  value,
  defaultValue,
  options,
  onChange,
  placeholder,
  disabled = false,
  id,
  className,
  ariaLabel,
  searchable = false,
  searchPlaceholder,
  emptyLabel,
  density = 'default',
  wrapOnMobile = false,
}: SelectFieldProps) {
  const uid = useId();
  const buttonId = id ?? `${uid}-button`;
  const listId = `${uid}-list`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const queryRef = useRef('');
  const queryTimer = useRef<number | undefined>(undefined);
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? '');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuBox, setMenuBox] = useState<MenuBox | null>(null);
  const [menuHost, setMenuHost] = useState<Element | null>(null);
  const [filter, setFilter] = useState('');
  const current = value ?? uncontrolled;
  const selectedIndex = options.findIndex((option) => option.value === current);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const visibleOptions = filterOptions(options, searchable ? filter : '');
  const isDisabled = disabled || options.length === 0;
  const shown = selectedOption?.label ?? placeholder ?? '';
  const accessibleName = ariaLabel && shown ? `${ariaLabel}, ${shown}` : ariaLabel || shown || undefined;
  const activeOptionId = open && visibleOptions[activeIndex] ? `${uid}-option-${activeIndex}` : undefined;

  useEffect(() => {
    return () => window.clearTimeout(queryTimer.current);
  }, []);

  useEffect(() => {
    if (open) {
      return;
    }
    setFilter('');
    setMenuBox(null);
    setMenuHost(null);
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const root = rootRef.current;
    if (!root) {
      return;
    }
    setMenuHost(root.closest('dialog') ?? document.body);

    const measure = (): void => {
      const rect = root.getBoundingClientRect();
      const gap = 8;
      const spaceBelow = window.innerHeight - rect.bottom - gap;
      const spaceAbove = rect.top - gap;
      const opensUp = spaceBelow < 240 && spaceAbove > spaceBelow;
      const available = opensUp ? spaceAbove : spaceBelow;
      const width = Math.min(Math.max(rect.width, 224), window.innerWidth - 2 * gap);
      setMenuBox({
        left: Math.max(gap, Math.min(rect.left, window.innerWidth - width - gap)),
        width,
        maxHeight: Math.min(320, Math.max(available, 0)),
        opensUp,
        top: rect.bottom + gap,
        bottom: window.innerHeight - rect.top + gap,
      });
    };

    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (root.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const onFocusIn = (event: FocusEvent): void => {
      if (event.target instanceof Node && !root.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false);
    };

    const onScroll = (event: Event): void => {
      const target = event.target;
      if (target instanceof Node && menuRef.current?.contains(target)) {
        return;
      }
      measure();
    };

    measure();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  const menuReady = menuBox !== null && menuHost !== null;

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!open || !menuReady || !menu) {
      return;
    }
    if (typeof menu.showPopover === 'function') {
      try {
        menu.showPopover();
      } catch {
        menu.removeAttribute('popover');
      }
    }
    if (searchable) {
      searchRef.current?.focus({ preventScroll: true });
    }
    return () => {
      if (!menu.isConnected || typeof menu.hidePopover !== 'function' || !menu.matches(':popover-open')) {
        return;
      }
      try {
        menu.hidePopover();
      } catch {
        // The menu can already be leaving the document.
      }
    };
  }, [menuReady, open, searchable]);

  useEffect(() => {
    if (!open || !menuReady || activeIndex < 0) {
      return;
    }
    const menu = optionsRef.current;
    const optionNode = document.getElementById(`${uid}-option-${activeIndex}`);
    if (!menu || !optionNode) {
      return;
    }
    const optionTop = optionNode.getBoundingClientRect().top - menu.getBoundingClientRect().top + menu.scrollTop;
    const optionBottom = optionTop + optionNode.offsetHeight;
    if (optionTop < menu.scrollTop) {
      menu.scrollTop = optionTop;
    } else if (optionBottom > menu.scrollTop + menu.clientHeight) {
      menu.scrollTop = optionBottom - menu.clientHeight;
    }
  }, [activeIndex, menuReady, open, uid]);

  const choose = (index: number): void => {
    const option = visibleOptions[index];
    if (!option || option.disabled) {
      return;
    }
    if (value === undefined) {
      setUncontrolled(option.value);
    }
    onChange?.(option.value);
    setOpen(false);
    if (searchable) triggerRef.current?.focus({ preventScroll: true });
  };

  const openAt = (index: number): void => {
    setActiveIndex(index);
    setOpen(true);
  };

  const preferredIndex = (): number => {
    const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;
    if (selected && selected.disabled !== true) {
      const visibleIndex = visibleOptions.findIndex((option) => option.value === selected.value);
      if (visibleIndex >= 0) {
        return visibleIndex;
      }
    }
    return firstEnabled(visibleOptions);
  };

  const onTypeahead = (char: string): void => {
    window.clearTimeout(queryTimer.current);
    queryRef.current = `${queryRef.current}${char}`.toLowerCase();
    queryTimer.current = window.setTimeout(() => {
      queryRef.current = '';
    }, 450);
    const found = matchOption(visibleOptions, queryRef.current, open ? activeIndex : -1);
    if (found >= 0) {
      openAt(found);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (isDisabled) {
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) {
        const currentIndex = preferredIndex();
        openAt(currentIndex >= 0 ? currentIndex : firstEnabled(visibleOptions, direction === -1));
        return;
      }
      setActiveIndex((currentIndex) => stepEnabled(visibleOptions, currentIndex < 0 ? (direction === 1 ? -1 : 0) : currentIndex, direction));
      return;
    }
    if ((event.key === 'Home' || event.key === 'End') && !(event.target instanceof HTMLInputElement)) {
      event.preventDefault();
      openAt(firstEnabled(visibleOptions, event.key === 'End'));
      return;
    }
    if (event.key === 'Enter' || (event.key === ' ' && !(event.target instanceof HTMLInputElement))) {
      event.preventDefault();
      if (!open) {
        openAt(preferredIndex());
        return;
      }
      choose(activeIndex);
      return;
    }
    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
      return;
    }
    if (event.key === 'Tab') {
      if (event.target instanceof HTMLInputElement) triggerRef.current?.focus({ preventScroll: true });
      setOpen(false);
      return;
    }
    if (!(event.target instanceof HTMLInputElement) && event.key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      onTypeahead(event.key);
    }
  };

  const menu =
    open && menuBox && menuHost
      ? createPortal(
          <div
            ref={menuRef}
            popover="manual"
            onMouseDown={(event: MouseEvent<HTMLDivElement>) => {
              if (event.target instanceof HTMLInputElement) {
                return;
              }
              event.preventDefault();
            }}
            style={{
              position: 'fixed',
              left: menuBox.left,
              width: menuBox.width,
              maxHeight: menuBox.maxHeight,
              margin: 0,
              right: 'auto',
              ...(menuBox.opensUp ? { top: 'auto', bottom: menuBox.bottom } : { top: menuBox.top, bottom: 'auto' }),
            }}
            className="z-50 flex flex-col overflow-hidden rounded-xl border border-white/20 bg-[#103532] p-0 text-ozora-cream shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
          >
            {searchable ? (
              <div className="relative shrink-0 border-b border-white/10 p-2">
                <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-5 top-5 text-ozora-cream/60" />
                <input
                  ref={searchRef}
                  value={filter}
                  autoComplete="off"
                  placeholder={searchPlaceholder}
                  role="combobox"
                  aria-expanded={true}
                  aria-autocomplete="list"
                  aria-label={searchPlaceholder ?? ariaLabel ?? shown}
                  aria-controls={listId}
                  aria-activedescendant={activeOptionId}
                  onChange={(event) => {
                    const next = event.target.value;
                    setFilter(next);
                    setActiveIndex(firstEnabled(filterOptions(options, next)));
                  }}
                  onKeyDown={onKeyDown}
                  className={`h-10 w-full rounded-lg border border-white/15 bg-black/25 pl-9 pr-3 text-sm text-ozora-cream outline-none placeholder:text-ozora-cream/55 focus:border-ozora-yellow ${wrapOnMobile ? 'max-md:h-11 max-md:text-base' : ''}`}
                />
              </div>
            ) : null}
            <div
              ref={optionsRef}
              id={listId}
              role="listbox"
              aria-labelledby={buttonId}
              className="min-h-0 flex-1 overflow-auto overscroll-contain p-1 [scrollbar-color:rgba(255,248,231,0.28)_transparent] [scrollbar-width:thin]"
            >
            {visibleOptions.length === 0 ? <p className="px-3 py-2.5 text-sm text-ozora-cream/50">{emptyLabel}</p> : null}
            {visibleOptions.map((option, index) => {
              const selected = option.value === current;
              const active = index === activeIndex;
              return (
                <Fragment key={option.value}>
                {option.group && option.group !== visibleOptions[index - 1]?.group ? (
                  <div role="presentation" className="border-t border-white/10 px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-ozora-cream/65">{option.group}</div>
                ) : null}
                <div
                  id={`${uid}-option-${index}`}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={option.disabled || undefined}
                  onMouseEnter={() => {
                    if (option.disabled !== true) {
                      setActiveIndex(index);
                    }
                  }}
                  onClick={() => choose(index)}
                  className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${optionClass(selected, active, option.disabled === true)} ${wrapOnMobile ? 'max-md:min-h-11' : ''}`}
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    {option.icon ? (
                      <span aria-hidden="true" className="shrink-0">
                        {option.icon}
                      </span>
                    ) : null}
                    <span className="min-w-0 break-words">{option.label}</span>
                  </span>
                  {option.description ? (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        selected ? 'bg-ozora-yellow/10 text-ozora-yellow' : 'bg-white/10 text-ozora-cream/75'
                      }`}
                    >
                      {option.description}
                    </span>
                  ) : null}
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                    {selected ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : null}
                  </span>
                </div>
                </Fragment>
              );
            })}
            </div>
          </div>,
          menuHost,
        )
      : null;

  return (
    <div ref={rootRef} className={`relative w-full ${className ?? ''}`.trim()}>
      <button
        ref={triggerRef}
        id={buttonId}
        type="button"
        role={searchable ? undefined : 'combobox'}
        disabled={isDisabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={searchable ? undefined : activeOptionId}
        aria-label={accessibleName}
        onClick={() => {
          if (isDisabled) {
            return;
          }
          if (open) {
            setOpen(false);
            return;
          }
          openAt(preferredIndex());
        }}
        onKeyDown={onKeyDown}
        className={`tn-select flex w-full items-center justify-between gap-3 px-3 text-left text-sm ${density === 'compact' ? 'min-h-10' : 'min-h-11'} ${wrapOnMobile ? 'max-md:py-2' : ''}`}
      >
        <span className={`flex min-w-0 flex-1 items-center gap-2 font-medium ${selectedOption ? 'text-ozora-cream' : 'text-ozora-cream/40'}`}>
          {selectedOption?.icon ? (
            <span aria-hidden="true" className="shrink-0">
              {selectedOption.icon}
            </span>
          ) : null}
          <span className={wrapOnMobile ? 'min-w-0 max-md:[overflow-wrap:anywhere] md:truncate' : 'truncate'}>{shown}</span>
        </span>
        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180 text-ozora-yellow' : 'text-ozora-cream/70'}`} />
      </button>
      {name ? <input type="hidden" name={name} value={current} disabled={disabled} /> : null}
      {menu}
    </div>
  );
}

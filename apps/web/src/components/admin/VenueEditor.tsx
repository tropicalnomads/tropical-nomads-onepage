'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { saveVenueAction } from '../../admin/venue-actions';
import { adminText } from '../../i18n/copy';
import { useLanguage } from '../../i18n/provider';
import { countryCodeFromInput } from '../../shop/postal';
import type { VenueChoice } from '../../venues/load';
import { Button, TextLink } from '../ui/Button';
import { CountrySelect } from '../ui/CountrySelect';
import { adminFieldClass } from './form';
import { PendingLabel, unconfirmedRequest } from './RequestPending';

export function VenueEditor({ open, onClose, onSaved, compactMobile = false }: {
  open: boolean; onClose: () => void; onSaved: (venue: VenueChoice) => void; compactMobile?: boolean;
}) {
  const { language } = useLanguage();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [address, setAddress] = useState('');
  const [mapUrl, setMapUrl] = useState('');
  const [mounted, setMounted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const text = (key: Parameters<typeof adminText>[1]) => adminText(language, key);

  useEffect(() => {
    if (!open) {
      return;
    }
    setName('');
    setCity('');
    setCountry('');
    setAddress('');
    setMapUrl('');
    setError('');
  }, [open]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
    }
    if (!open && dialog?.open) {
      dialog.close();
    }
  }, [open]);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    if (saving.current) return;
    setError('');
    const data = new FormData();
    data.set('name', name);
    data.set('city', city);
    data.set('country', country);
    data.set('isoCountry', countryCodeFromInput(country) ?? '');
    data.set('address', address);
    data.set('mapUrl', mapUrl);
    saving.current = true;
    setPending(true);
    let saved: Awaited<ReturnType<typeof saveVenueAction>>;
    try {
      saved = await saveVenueAction(data);
    } catch {
      setError(unconfirmedRequest(language));
      return;
    } finally {
      saving.current = false;
      setPending(false);
    }
    if (saved.notice !== 'saved') {
      setError(text('venueInvalid'));
      return;
    }
    const venue = saved.venue;
    onSaved({
      id: venue.id,
      name: venue.name ?? name.trim(),
      city: venue.city ?? city.trim(),
      country: venue.country ?? country.trim(),
      ...(venue.address ? { address: venue.address } : {}),
      ...(venue.mapUrl ? { mapUrl: venue.mapUrl } : {}),
    });
    onClose();
  }

  if (!mounted || !open) {
    return null;
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        if (saving.current || document.querySelector(':popover-open')) {
          return;
        }
        onClose();
      }}
      className={`m-auto max-h-[90vh] w-[min(94vw,36rem)] overflow-y-auto rounded-[2rem] border border-white/15 bg-ozora-navy p-0 text-ozora-cream shadow-[0_30px_120px_rgba(0,0,0,0.7)] backdrop:bg-black/80 ${compactMobile ? 'max-md:max-h-[90dvh]' : ''}`}
    >
      <form onSubmit={onSubmit} className={`space-y-4 p-5 md:p-7 ${compactMobile ? 'max-md:space-y-3 max-md:p-4' : ''}`}>
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">{text('venueProfile')}</h2>
          <TextLink onClick={onClose} disabled={pending} className={compactMobile ? 'max-md:inline-flex max-md:min-h-11 max-md:items-center max-md:px-2' : undefined}>{text('cancel')}</TextLink>
        </div>
        <label className="block text-sm font-bold">
          {text('venue')}
          <input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className={`${adminFieldClass} mt-2`} />
        </label>
        <label className="block text-sm font-bold">
          {text('city')}
          <input required maxLength={80} value={city} onChange={(event) => setCity(event.target.value)} className={`${adminFieldClass} mt-2`} />
        </label>
        <label className="block text-sm font-bold">
          {text('country')}
          <div className="mt-2">
            <CountrySelect
              ariaLabel={text('country')}
              value={country}
              placeholder={text('country')}
              searchPlaceholder={text('searchCountry')}
              emptyLabel={text('noCountry')}
              onChange={setCountry}
            />
          </div>
        </label>
        <label className="block text-sm font-bold">
          {text('venueAddress')}
          <input maxLength={240} value={address} onChange={(event) => setAddress(event.target.value)} className={`${adminFieldClass} mt-2`} />
        </label>
        <label className="block text-sm font-bold">
          {text('venueMap')}
          <input value={mapUrl} onChange={(event) => setMapUrl(event.target.value)} placeholder="https://maps.app.goo.gl/" className={`${adminFieldClass} mt-2`} />
        </label>
        {error ? <p role="alert" className="text-sm font-semibold text-ozora-coral">{error}</p> : null}
        <footer className="tn-form-actions tn-form-actions--dialog flex justify-end">
          <Button type="submit" disabled={pending || country.trim() === ''} className={compactMobile ? 'max-md:h-auto max-md:min-h-11 max-md:w-full max-md:py-2' : undefined}>
            <PendingLabel pending={pending} label={text('saving')}>{text('saveVenue')}</PendingLabel>
          </Button>
        </footer>
      </form>
    </dialog>,
    document.body,
  );
}

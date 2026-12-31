'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { saveArtistAction } from '../../admin/artist-actions';
import { artistGenreLimit, genreChoices, toggleArtistGenre } from '../../artists/genres';
import type { ArtistProfile, ArtistProfileLink } from '../../artists/profile';
import { artistCropSize } from '../../shop/crop-image';
import { adminText } from '../../i18n/copy';
import { useLanguage } from '../../i18n/provider';
import { canonicalCountryName, countryCodeFromInput } from '../../shop/postal';
import { CroppedImageField } from './CroppedImageField';
import { adminFieldClass } from './form';
import { MarkdownField } from './MarkdownField';
import { PendingLabel, unconfirmedRequest } from './RequestPending';
import { Button, TextLink } from '../ui/Button';
import { CountrySelect } from '../ui/CountrySelect';

export function ArtistEditor({
  artist,
  open,
  createOnly = false,
  onClose,
  onSaved,
}: {
  artist?: ArtistProfile;
  open: boolean;
  createOnly?: boolean;
  onClose: () => void;
  onSaved: (artist: ArtistProfile) => void;
}) {
  const { language } = useLanguage();
  const [name, setName] = useState(artist?.name ?? '');
  const [country, setCountry] = useState(artist?.country ?? '');
  const [livesIn, setLivesIn] = useState(artist?.livesIn ?? '');
  const [genres, setGenres] = useState<string[]>(artist?.genres ?? []);
  const [bio, setBio] = useState(artist?.bio ?? '');
  const [bioPt, setBioPt] = useState(artist?.bioPt ?? '');
  const [role, setRole] = useState(artist?.role ?? '');
  const [base, setBase] = useState(artist?.base ?? '');
  const [youtube, setYoutube] = useState(artist?.links?.youtube ?? '');
  const [pressKit, setPressKit] = useState(artist?.links?.pressKit ?? '');
  const [soundcloud, setSoundcloud] = useState(artist?.soundcloud ?? '');
  const [instagram, setInstagram] = useState(artist?.instagram ?? '');
  const [website, setWebsite] = useState(artist?.website ?? '');
  const [facebook, setFacebook] = useState(artist?.links?.facebook ?? '');
  const [mixcloud, setMixcloud] = useState(artist?.links?.mixcloud ?? '');
  const [spotify, setSpotify] = useState(artist?.links?.spotify ?? '');
  const [beatport, setBeatport] = useState(artist?.links?.beatport ?? '');
  const [bandcamp, setBandcamp] = useState(artist?.links?.bandcamp ?? '');
  const [tiktok, setTiktok] = useState(artist?.links?.tiktok ?? '');
  const [act, setAct] = useState(artist?.act ?? '');
  const [tier, setTier] = useState(artist?.tier ?? '');
  const [sets, setSets] = useState<ArtistProfileLink[]>(artist?.sets ?? []);
  const [releases, setReleases] = useState<ArtistProfileLink[]>(artist?.releases ?? []);
  const [projects, setProjects] = useState<ArtistProfileLink[]>(artist?.projects ?? []);
  const [preview, setPreview] = useState<string | undefined>(artist?.photo);
  const [imageFile, setImageFile] = useState<File>();
  const [imageRemoved, setImageRemoved] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const headingId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);

  useEffect(() => {
    setName(artist?.name ?? '');
    setCountry(artist?.country ?? '');
    setLivesIn(artist?.livesIn ?? '');
    setGenres(artist?.genres ?? []);
    setBio(artist?.bio ?? '');
    setBioPt(artist?.bioPt ?? '');
    setRole(artist?.role ?? '');
    setBase(artist?.base ?? '');
    setYoutube(artist?.links?.youtube ?? '');
    setPressKit(artist?.links?.pressKit ?? '');
    setSoundcloud(artist?.soundcloud ?? '');
    setInstagram(artist?.instagram ?? '');
    setWebsite(artist?.website ?? '');
    setFacebook(artist?.links?.facebook ?? '');
    setMixcloud(artist?.links?.mixcloud ?? '');
    setSpotify(artist?.links?.spotify ?? '');
    setBeatport(artist?.links?.beatport ?? '');
    setBandcamp(artist?.links?.bandcamp ?? '');
    setTiktok(artist?.links?.tiktok ?? '');
    setAct(artist?.act ?? '');
    setTier(artist?.tier ?? '');
    setSets(artist?.sets ?? []);
    setReleases(artist?.releases ?? []);
    setProjects(artist?.projects ?? []);
    setPreview(artist?.photo);
    setImageFile(undefined);
    setImageRemoved(false);
    setError('');
  }, [artist, open]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    if (!mounted || !open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [mounted, open]);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (saving.current) return;
    setError('');
    const data = new FormData();
    if (artist?.id) {
      data.set('id', artist.id);
    }
    const countryName = canonicalCountryName(country.trim());
    const isoCountry = countryCodeFromInput(countryName) ?? '';
    data.set('name', name);
    data.set('country', countryName);
    data.set('livesIn', livesIn);
    data.set('isoCountry', isoCountry);
    data.set('genres', genres.join(', '));
    data.set('bio', bio);
    data.set('bioPt', bioPt);
    data.set('role', role);
    data.set('base', base);
    data.set('youtube', youtube);
    data.set('pressKit', pressKit);
    data.set('soundcloud', soundcloud);
    data.set('instagram', instagram);
    data.set('website', website);
    data.set('facebook', facebook);
    data.set('mixcloud', mixcloud);
    data.set('spotify', spotify);
    data.set('beatport', beatport);
    data.set('bandcamp', bandcamp);
    data.set('tiktok', tiktok);
    data.set('act', act);
    data.set('tier', tier);
    data.set('sets', JSON.stringify(sets.filter((item) => item.label.trim() && item.href.trim())));
    data.set('releases', JSON.stringify(releases.filter((item) => item.label.trim() && item.href.trim())));
    data.set('projects', JSON.stringify(projects.filter((item) => item.label.trim() && item.href.trim())));
    data.set('imageAction', imageRemoved ? 'remove' : 'keep');
    if (imageFile) {
      data.set('image', imageFile);
    }
    saving.current = true;
    setPending(true);
    let saved: Awaited<ReturnType<typeof saveArtistAction>>;
    try {
      saved = await saveArtistAction(data, createOnly);
    } catch {
      setError(unconfirmedRequest(language));
      return;
    } finally {
      saving.current = false;
      setPending(false);
    }
    if (saved.notice === 'exists') {
      setError(language === 'pt' ? 'Já existe um artista com esse nome no catálogo.' : 'An artist with that name already exists in the catalog.');
      return;
    }
    if (saved.notice !== 'saved') {
      setError(adminText(language, 'artistInvalid'));
      return;
    }
    onSaved({
      id: saved.id,
      name: name.trim(),
      country: countryName,
      ...(livesIn.trim() ? { livesIn: livesIn.trim() } : {}),
      ...(isoCountry ? { isoCountry, flag: isoCountry } : {}),
      genres,
      bio: bio.trim(),
      soundcloud: soundcloud.trim(),
      instagram: instagram.trim(),
      website: website.trim(),
      ...(role.trim() ? { role: role.trim() } : {}),
      ...(tier === 'roster' || tier === 'founder' ? { tier } : {}),
      ...(imageRemoved ? {} : { photo: imageFile ? `/artists/media/${saved.id}` : artist?.photo }),
    });
    onClose();
  }

  if (!mounted || !open) {
    return null;
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        if (saving.current || document.querySelector(':popover-open')) {
          return;
        }
        onClose();
      }}
      className="!inset-x-auto !bottom-auto !top-0 !m-auto !h-dvh !max-h-dvh !w-full !max-w-[1600px] !overflow-hidden !rounded-none !border-0 !p-0 bg-ozora-navy text-ozora-cream backdrop:bg-black/80"
    >
      <form onSubmit={onSubmit} className="flex h-full min-h-0 flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-5 py-4 md:px-7">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-ozora-yellow">{adminText(language, 'artistProfile')}</p>
            <h2 id={headingId} className="mt-1 break-words font-display text-2xl font-bold">{artist?.name || adminText(language, 'artistName')}</h2>
          </div>
          <TextLink onClick={onClose} disabled={pending} className="max-sm:min-h-11 max-sm:min-w-11">{adminText(language, 'cancel')}</TextLink>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto grid max-w-6xl items-start gap-6 p-5 md:grid-cols-[16rem_minmax(0,1fr)] md:p-7">
            <CroppedImageField
              preview={preview}
              aspect={1}
              aspectClass="aspect-square"
              output={artistCropSize}
              fileName="artist.webp"
              labels={{
                title: adminText(language, 'artistPhoto'),
                ratio: adminText(language, 'artistPhotoRatio'),
                remove: adminText(language, 'removeImage'),
                noImage: adminText(language, 'artistNoPhoto'),
                placeholder: adminText(language, 'artistPhotoPlaceholder'),
                replace: adminText(language, 'replaceImage'),
                upload: adminText(language, 'uploadImage'),
                help: adminText(language, 'artistPhotoHelp'),
                invalid: adminText(language, 'imageInvalid'),
                cropTitle: adminText(language, 'artistCrop'),
                cropHelp: adminText(language, 'artistCropHelp'),
                cancel: adminText(language, 'cancel'),
                zoom: adminText(language, 'zoom'),
                cropping: adminText(language, 'croppingImage'),
                use: adminText(language, 'useImage'),
              }}
              onChange={(next) => {
                setPreview(next.preview);
                setImageFile(next.file);
                setImageRemoved(next.removed);
              }}
            />
            <div className="space-y-4">
              <section className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-2 sm:p-5">
              <h3 className="col-span-full font-display text-lg font-bold">{language === 'pt' ? 'Identidade' : 'Identity'}</h3>
              <label className="col-span-full block text-sm font-bold">
                {adminText(language, 'artistName')}
                <input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className={`${adminFieldClass} mt-2`} />
              </label>
              <label className="block text-sm font-bold">
                {adminText(language, 'country')}
                <div className="mt-2">
                  <CountrySelect
                    ariaLabel={adminText(language, 'country')}
                    value={country}
                    placeholder={adminText(language, 'country')}
                    searchPlaceholder={adminText(language, 'searchCountry')}
                    emptyLabel={adminText(language, 'noCountry')}
                    onChange={setCountry}
                  />
                </div>
              </label>
              <label className="block text-sm font-bold">
                {adminText(language, 'livesIn')}
                <input maxLength={120} value={livesIn} onChange={(event) => setLivesIn(event.target.value)} placeholder="Dublin" className={`${adminFieldClass} mt-2`} />
              </label>
              <label className="block text-sm font-bold">
                {language === 'pt' ? 'Função' : 'Role'}
                <input maxLength={120} value={role} onChange={(event) => setRole(event.target.value)} className={`${adminFieldClass} mt-2`} />
              </label>
              <label className="block text-sm font-bold">
                {language === 'pt' ? 'Base' : 'Base'}
                <input maxLength={120} value={base} onChange={(event) => setBase(event.target.value)} className={`${adminFieldClass} mt-2`} />
              </label>
              <label className="block text-sm font-bold">
                {language === 'pt' ? 'Tipo' : 'Act'}
                <select value={act} onChange={(event) => setAct(event.target.value)} className={`${adminFieldClass} mt-2`}>
                  <option value="">{language === 'pt' ? 'Não definido' : 'Not set'}</option>
                  <option value="dj">DJ</option>
                  <option value="live">Live</option>
                </select>
              </label>
              <label className="block text-sm font-bold">
                {language === 'pt' ? 'Roster público' : 'Public roster'}
                <select value={tier} onChange={(event) => setTier(event.target.value)} className={`${adminFieldClass} mt-2`}>
                  <option value="">{language === 'pt' ? 'Fora do roster' : 'Not on the roster'}</option>
                  <option value="roster">Roster</option>
                  <option value="founder">{language === 'pt' ? 'Fundador' : 'Founder'}</option>
                </select>
              </label>
              </section>
              <section aria-label={adminText(language, 'genres')} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">{adminText(language, 'genres')}</h3>
                  <span className="text-xs tabular-nums text-ozora-cream/70">{genres.length} / {artistGenreLimit}</span>
                </div>
                <p className="mt-1 text-sm text-ozora-cream/70">{language === 'pt' ? 'Estes estilos aparecem nos lineups dos eventos.' : 'These genres appear in event lineups.'}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {genreChoices(genres).map((genre) => {
                    const selected = genres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        aria-pressed={selected}
                        disabled={!selected && genres.length >= artistGenreLimit}
                        onClick={() => setGenres((current) => toggleArtistGenre(current, genre))}
                        className={`rounded-full border px-3 py-1.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${selected ? 'border-ozora-yellow bg-ozora-yellow text-ozora-ink' : 'border-white/15 text-ozora-cream hover:border-ozora-turquoise/50'}`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
              </section>
              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
              <MarkdownField
                id="artist-bio"
                name="bio"
                value={bio}
                maxLength={8000}
                rows={5}
                label={adminText(language, 'artistBio')}
                boldLabel={adminText(language, 'boldText')}
                italicLabel={adminText(language, 'italicText')}
                help={adminText(language, 'markdownHelp')}
                previewLabel={adminText(language, 'preview')}
                onChange={setBio}
              />
              <div className="mt-4">
                <MarkdownField
                  id="artist-bio-pt"
                  name="bioPt"
                  value={bioPt}
                  maxLength={8000}
                  rows={5}
                  label={language === 'pt' ? 'Biografia em português' : 'Portuguese biography'}
                  boldLabel={adminText(language, 'boldText')}
                  italicLabel={adminText(language, 'italicText')}
                  help={adminText(language, 'markdownHelp')}
                  previewLabel={adminText(language, 'preview')}
                  onChange={setBioPt}
                />
              </div>
              </section>
              <section className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-2 sm:p-5">
              <h3 className="col-span-full font-display text-lg font-bold">{language === 'pt' ? 'Links públicos' : 'Public links'}</h3>
              <label className="block text-sm font-bold">
                {adminText(language, 'soundcloud')}
                <input value={soundcloud} onChange={(event) => setSoundcloud(event.target.value)} placeholder="https://soundcloud.com/" className={`${adminFieldClass} mt-2`} />
              </label>
              <label className="block text-sm font-bold">
                {adminText(language, 'instagram')}
                <input value={instagram} onChange={(event) => setInstagram(event.target.value)} placeholder="https://instagram.com/" className={`${adminFieldClass} mt-2`} />
              </label>
              <label className="col-span-full block text-sm font-bold">
                {adminText(language, 'website')}
                <input value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://" className={`${adminFieldClass} mt-2`} />
              </label>
              <label className="block text-sm font-bold">
                YouTube
                <input value={youtube} onChange={(event) => setYoutube(event.target.value)} placeholder="https://www.youtube.com/" className={`${adminFieldClass} mt-2`} />
              </label>
              <label className="block text-sm font-bold">
                {language === 'pt' ? 'Press kit' : 'Press kit'}
                <input value={pressKit} onChange={(event) => setPressKit(event.target.value)} placeholder="https://" className={`${adminFieldClass} mt-2`} />
              </label>
              {([
                ['Facebook', facebook, setFacebook],
                ['Mixcloud', mixcloud, setMixcloud],
                ['Spotify', spotify, setSpotify],
                ['Beatport', beatport, setBeatport],
                ['Bandcamp', bandcamp, setBandcamp],
                ['TikTok', tiktok, setTiktok],
              ] as const).map(([label, value, setValue]) => (
                <label key={label} className="block text-sm font-bold">
                  {label}
                  <input value={value} onChange={(event) => setValue(event.target.value)} placeholder="https://" className={`${adminFieldClass} mt-2`} />
                </label>
              ))}
              </section>
              <ContentListEditor title={language === 'pt' ? 'Mixes' : 'Mixes'} items={sets} onChange={setSets} language={language} />
              <ContentListEditor title={language === 'pt' ? 'Lançamentos' : 'Releases'} items={releases} onChange={setReleases} language={language} details />
              <ContentListEditor title={language === 'pt' ? 'Projetos' : 'Projects'} items={projects} onChange={setProjects} language={language} />
            </div>
          </div>
        </div>
        <footer className="flex shrink-0 items-center justify-end gap-4 border-t border-white/10 px-5 py-4 md:px-7">
          {error ? <p role="alert" className="mr-auto text-sm font-semibold text-ozora-coral">{error}</p> : null}
          <Button type="submit" disabled={pending}>
            <PendingLabel pending={pending} label={adminText(language, 'saving')}>{adminText(language, 'saveArtist')}</PendingLabel>
          </Button>
        </footer>
      </form>
    </dialog>,
    document.body,
  );
}

function ContentListEditor({
  title,
  items,
  onChange,
  language,
  details = false,
}: {
  title: string;
  items: ArtistProfileLink[];
  onChange: (items: ArtistProfileLink[]) => void;
  language: string;
  details?: boolean;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold">{title}</h3>
        <button type="button" className="text-sm font-semibold text-ozora-turquoise" onClick={() => onChange([...items, { label: '', href: '' }])}>
          {language === 'pt' ? 'Adicionar' : 'Add'}
        </button>
      </div>
      <div className="mt-3 space-y-3">
        {items.map((item, index) => (
          <div key={`${title}-${index}`} className="grid gap-2 sm:grid-cols-2">
            <input value={item.label} placeholder={language === 'pt' ? 'Nome' : 'Label'} onChange={(event) => onChange(items.map((current, itemIndex) => itemIndex === index ? { ...current, label: event.target.value } : current))} className={adminFieldClass} />
            <input value={item.href} placeholder="https://" onChange={(event) => onChange(items.map((current, itemIndex) => itemIndex === index ? { ...current, href: event.target.value } : current))} className={adminFieldClass} />
            {details ? (
              <>
                <input value={item.badge ?? ''} placeholder={language === 'pt' ? 'Selo' : 'Badge'} onChange={(event) => onChange(items.map((current, itemIndex) => itemIndex === index ? { ...current, badge: event.target.value } : current))} className={adminFieldClass} />
                <input value={item.releasedAt ?? ''} placeholder="2025-01-31" onChange={(event) => onChange(items.map((current, itemIndex) => itemIndex === index ? { ...current, releasedAt: event.target.value } : current))} className={adminFieldClass} />
                <input value={item.image ?? ''} placeholder={language === 'pt' ? 'Imagem' : 'Image'} onChange={(event) => onChange(items.map((current, itemIndex) => itemIndex === index ? { ...current, image: event.target.value } : current))} className={`${adminFieldClass} sm:col-span-2`} />
              </>
            ) : null}
            <button type="button" className="w-fit text-sm font-semibold text-ozora-coral" onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}>
              {language === 'pt' ? 'Remover' : 'Remove'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

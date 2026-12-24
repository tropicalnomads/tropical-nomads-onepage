'use client';

import { ArrowLeft, ArrowUpRight, CalendarDays, Check, Copy, Download, FileImage, Images, Instagram, LoaderCircle, UploadCloud, UserRound } from 'lucide-react';
import { useActionState, useRef, useState, type ReactNode } from 'react';
import type { SocialDesigner, SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { downloadSocialArt, saveBriefPressKitAction, socialFormAction } from '../social-actions';
import { DesignerSelect } from './DesignerSelect';
import { SocialExternalLink, SocialStatus, SocialSubmit, socialAction, socialField, socialFocus, socialHero, socialPanel } from './SocialUI';

const copy = {
  en: {
    brief: 'Post brief', caption: 'Caption', copy: 'Copy caption', download: 'Download art', upload: 'Upload art',
    approve: 'Approve', changes: 'Request changes', posted: 'Mark posted', restore: 'Restore this version',
    live: 'Live Instagram URL', track: 'Suggested track', press: 'Press kit', missing: 'Press kit missing or private',
    save: 'Save brief', versions: 'Art versions', note: 'Review note', winner: 'Raffle winner', tbt: 'TBT photo folder',
    back: 'Social Media', event: 'Event', date: 'Date', hour: 'Hour', designer: 'Designer', unassigned: 'Unassigned',
    studio: 'Design studio', openPress: 'Open press kit', artwork: 'Artwork', artHint: 'Choose a JPG, PNG, WebP, MP4, or PDF.',
    noArt: 'No artwork uploaded yet.', approvedArt: 'Approved version', review: 'Review', publish: 'Publish',
    noApproval: 'Upload artwork before approving.', publishHint: 'After publishing on Instagram, save the live link here.',
    openPost: 'Open live post', rewrite: 'Rewrite with Grok', copied: 'Copied', copyError: 'Couldn’t copy the caption. You can select and copy it manually.',
    downloadError: 'Couldn’t download the artwork. Try again.',
    captionAlt: 'Second-language caption (optional)', channels: 'Publication channels',
    channelsHint: 'Instagram stays on the calendar. Tick any other channels you plan to use.',
    newKit: 'New press-kit URL', kitHint: 'Replace a private or outdated link with a shareable HTTPS URL.',
    saveKit: 'Save press-kit link', kitSaved: 'Press-kit link saved.', invalidKit: 'Enter a valid HTTPS URL.',
    kitFailed: 'Couldn’t save the press-kit link. Try again.', noArtist: 'No artist profile is linked to this brief.',
  },
  pt: {
    brief: 'Brief do post', caption: 'Legenda', copy: 'Copiar legenda', download: 'Descarregar arte', upload: 'Enviar arte',
    approve: 'Aprovar', changes: 'Pedir alterações', posted: 'Marcar publicado', restore: 'Restaurar esta versão',
    live: 'URL do Instagram', track: 'Faixa sugerida', press: 'Press kit', missing: 'Press kit em falta ou privado',
    save: 'Guardar brief', versions: 'Versões da arte', note: 'Nota de revisão', winner: 'Vencedor do sorteio', tbt: 'Pasta de fotos TBT',
    back: 'Redes sociais', event: 'Evento', date: 'Data', hour: 'Hora', designer: 'Designer', unassigned: 'Sem designer',
    studio: 'Estúdio de design', openPress: 'Abrir press kit', artwork: 'Arte', artHint: 'Escolhe um ficheiro JPG, PNG, WebP, MP4 ou PDF.',
    noArt: 'Ainda não foi enviada nenhuma arte.', approvedArt: 'Versão aprovada', review: 'Revisão', publish: 'Publicação',
    noApproval: 'Envia a arte antes de aprovar.', publishHint: 'Depois de publicar no Instagram, guarda aqui o link do post.',
    openPost: 'Abrir post publicado', rewrite: 'Reescrever com Grok', copied: 'Copiado', copyError: 'Não foi possível copiar a legenda. Podes selecioná-la e copiá-la manualmente.',
    downloadError: 'Não foi possível descarregar a arte. Tenta novamente.',
    captionAlt: 'Legenda noutro idioma (opcional)', channels: 'Canais de publicação',
    channelsHint: 'O Instagram continua no calendário. Marca os outros canais que pretendes usar.',
    newKit: 'Novo URL do press kit', kitHint: 'Substitui um link privado ou desatualizado por um URL HTTPS partilhável.',
    saveKit: 'Guardar link do press kit', kitSaved: 'Link do press kit guardado.', invalidKit: 'Introduz um URL HTTPS válido.',
    kitFailed: 'Não foi possível guardar o link. Tenta novamente.', noArtist: 'Nenhum perfil de artista está associado a este brief.',
  },
} as const;

function StudioTitle({ step, children }: { step: string; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-3 font-display text-xl font-bold text-ozora-cream">
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-ozora-turquoise/10 text-xs font-bold text-ozora-turquoise" aria-hidden="true">{step}</span>{children}
    </h2>
  );
}

const fieldLabel = 'block min-w-0 space-y-1.5 text-sm font-semibold text-ozora-cream/85';
const utilityButton = `${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`;

export function PostBrief({
  post,
  assets,
  admin,
  designers,
  event,
  artistId,
  pressKit,
  bio,
  bioPt,
}: {
  post: SocialPost;
  assets: { id: string; version: number; contentType: string }[];
  admin: boolean;
  designers: SocialDesigner[];
  event?: { id: string; title: string };
  artistId?: string;
  pressKit?: string;
  bio?: string;
  bioPt?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const artistBio = language === 'pt' ? bioPt || bio : bio || bioPt;
  const hasPressKitSection = post.type === 'artist' || Boolean(artistId || pressKit || artistBio);
  const studioStep = (step: number) => String(step + Number(hasPressKitSection)).padStart(2, '0');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const [downloadState, setDownloadState] = useState<'idle' | 'pending' | 'error'>('idle');
  const captionField = useRef<HTMLTextAreaElement>(null);
  const approved = assets.find((asset) => asset.id === post.approvedAssetId) ?? assets[assets.length - 1];
  const today = new Date().toISOString().slice(0, 10);
  const returnTo = `/social/${post.id}`;

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(captionField.current?.value ?? post.caption);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  }

  async function download() {
    if (!approved) return;
    setDownloadState('pending');
    try {
      const file = await downloadSocialArt(approved.id);
      const link = document.createElement('a');
      link.href = `data:${file.contentType};base64,${file.base64}`;
      const extension = file.contentType.split('/')[1];
      link.download = `${post.name}-v${approved.version}${extension ? `.${extension}` : ''}`;
      link.click();
      setDownloadState('idle');
    } catch {
      setDownloadState('error');
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-5 sm:px-7 sm:py-7">
      <a href="/social" className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-ozora-turquoise hover:bg-white/5 ${socialFocus}`}><ArrowLeft size={16} aria-hidden="true" />{text.back}</a>
      <header className={socialHero}>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise">{text.studio} / {text.brief}</p>
        <h1 className="break-words font-display text-3xl font-bold tracking-tight text-ozora-cream sm:text-5xl">{post.name}</h1>
        <div className="mt-4"><SocialStatus post={post} today={today} /></div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-sm text-ozora-cream/80">
          <span className="flex items-center gap-2"><CalendarDays size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />{post.scheduledOn} · {post.hour} · {post.timezone}</span>
          <span className="flex min-w-0 items-center gap-2 break-all"><UserRound size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />{post.designer || text.unassigned}</span>
          {admin && event ? <a href={`/admin/events/${encodeURIComponent(event.id)}?part=social`} className={`inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold text-ozora-turquoise hover:bg-white/5 ${socialFocus}`}>{event.title}<ArrowUpRight size={14} className="shrink-0" aria-hidden="true" /></a> : null}
        </div>
      </header>
      {post.reviewNote ? (
        <aside className="rounded-2xl border border-ozora-coral/30 bg-ozora-coral/10 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-ozora-coral">{text.note}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ozora-cream">{post.reviewNote}</p>
        </aside>
      ) : null}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 gap-4">
          {hasPressKitSection ? <section className={socialPanel}>
            <StudioTitle step="01">{text.press}</StudioTitle>
            <div className="mt-4">
              {pressKit ? <SocialExternalLink href={pressKit}>{text.openPress}</SocialExternalLink> : <p className="rounded-xl border border-dashed border-ozora-coral/30 p-3 text-sm text-ozora-coral">{text.missing}</p>}
            </div>
            {artistBio ? <p className="mt-4 whitespace-pre-line break-words text-sm leading-relaxed text-ozora-cream/80">{artistBio}</p> : null}
            {admin && (artistId ? <PressKitForm artistId={artistId} /> : <p className="mt-3 text-sm text-ozora-cream/65">{text.noArtist}</p>)}
          </section> : null}
          <section className={`${socialPanel} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StudioTitle step={studioStep(1)}>{text.caption}</StudioTitle>
              <button type="button" onClick={() => void copyCaption()} className={utilityButton}>
                {copyState === 'copied' ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                <span aria-live="polite">{copyState === 'copied' ? text.copied : text.copy}</span>
              </button>
            </div>
            {copyState === 'error' ? <p role="alert" className="text-sm text-ozora-coral">{text.copyError}</p> : null}
            <form key={post.version} action={socialFormAction} className="space-y-4">
              <PostActionFields post={post} returnTo={returnTo} />
              <textarea key={post.caption} ref={captionField} aria-label={text.caption} name="caption" defaultValue={post.caption} onChange={() => setCopyState('idle')} rows={8} className={`${socialField} resize-y py-3 leading-relaxed`} />
              <label className={fieldLabel}>{text.captionAlt}<textarea name="captionAlt" defaultValue={post.captionAlt ?? ''} rows={4} className={`${socialField} resize-y py-3 leading-relaxed`} /></label>
              <label className={fieldLabel}>{text.track}<input name="track" defaultValue={post.track ?? ''} className={socialField} /></label>
              <fieldset className="rounded-2xl border border-white/10 bg-white/5 px-3 pb-3">
                <legend className="px-1 text-sm font-bold text-ozora-cream">{text.channels}</legend>
                <p className="my-2 text-sm text-ozora-cream/70">{text.channelsHint}</p>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ozora-turquoise/10 px-3 text-sm font-semibold text-ozora-turquoise"><Instagram size={16} aria-hidden="true" />Instagram</span>
                  {admin ? <input type="hidden" name="channels" value="instagram" /> : null}
                  {(['facebook', 'whatsapp'] as const).map((channel) => (
                    <label key={channel} className="flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-3 text-sm text-ozora-cream has-[:checked]:border-ozora-turquoise/50">
                      <input type="checkbox" name="channels" value={channel} defaultChecked={post.channels.includes(channel)} disabled={!admin} className="size-4 accent-ozora-turquoise" />{channel === 'facebook' ? 'Facebook' : 'WhatsApp'}
                    </label>
                  ))}
                </div>
              </fieldset>
              {admin ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className={fieldLabel}>{text.date}<input type="date" name="scheduledOn" defaultValue={post.scheduledOn} className={`${socialField} [color-scheme:dark]`} /></label>
                  <label className={fieldLabel}>{text.hour}<input name="hour" defaultValue={post.hour} className={socialField} /></label>
                  <DesignerSelect name="designerUserId" label={text.designer} selectedId={post.designerUserId} designers={designers} />
                </div>
              ) : null}
              {admin && post.type === 'raffle_result' ? <label className={fieldLabel}>{text.winner}<input name="raffleWinner" defaultValue={post.raffleWinner ?? ''} className={socialField} /></label> : null}
              {admin && post.type === 'tbt' ? <label className={fieldLabel}>{text.tbt}<input name="tbtPhotoFolder" defaultValue={post.tbtPhotoFolder ?? ''} className={socialField} /></label> : null}
              <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
                <SocialSubmit name="intent" value="save-post" tone="primary">{text.save}</SocialSubmit>
                {admin ? <SocialSubmit name="intent" value="rewrite">{text.rewrite}</SocialSubmit> : null}
              </div>
            </form>
          </section>
        </div>
        <div className="grid min-w-0 gap-4">
          <section className={`${socialPanel} space-y-4`}>
            <StudioTitle step={studioStep(2)}>{text.artwork}</StudioTitle>
            <form action={socialFormAction} className="rounded-2xl border border-dashed border-ozora-turquoise/35 bg-ozora-turquoise/5 p-3 sm:p-4">
              <PostActionFields post={post} returnTo={returnTo} intent="upload" />
              <label className={fieldLabel}>
                <span className="flex items-center gap-2"><FileImage size={16} className="text-ozora-turquoise" aria-hidden="true" />{text.upload}</span>
                <span className="block text-xs font-normal text-ozora-cream/70">{text.artHint}</span>
                <input type="file" name="art" accept="image/jpeg,image/png,image/webp,video/mp4,application/pdf" className={`${socialField} file:mr-2 file:cursor-pointer file:rounded-md file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-ozora-cream`} />
              </label>
              <SocialSubmit tone="turquoise" className="mt-3 w-full"><UploadCloud size={16} aria-hidden="true" />{text.upload}</SocialSubmit>
            </form>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ozora-cream"><Images size={16} className="text-ozora-turquoise" aria-hidden="true" />{text.versions}</h3>
              {approved ? (
                <button type="button" onClick={() => void download()} disabled={downloadState === 'pending'} aria-busy={downloadState === 'pending'} className={utilityButton}>
                  {downloadState === 'pending' ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}{text.download}
                </button>
              ) : null}
            </div>
            {downloadState === 'error' ? <p role="alert" className="text-sm text-ozora-coral">{text.downloadError}</p> : null}
            {assets.length ? (
              <ul className="space-y-2">
                {assets.map((asset) => (
                  <li key={asset.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-ozora-cream">
                    <div className="min-w-0">
                      <p className="font-bold">v{asset.version} <span className="text-xs font-normal text-ozora-cream/65">· {asset.contentType}</span></p>
                      {asset.id === post.approvedAssetId ? <p className="text-xs font-semibold text-ozora-turquoise">{text.approvedArt}</p> : null}
                    </div>
                    {admin ? (
                      <form action={socialFormAction}>
                        <PostActionFields post={post} returnTo={returnTo} intent="restore" />
                        <input type="hidden" name="assetId" value={asset.id} />
                        <SocialSubmit>{text.restore}</SocialSubmit>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-xl border border-dashed border-white/15 p-3 text-sm text-ozora-cream/70">{text.noArt}</p>}
          </section>
          {admin ? (
            <section className={`${socialPanel} space-y-4`}>
              <StudioTitle step={studioStep(3)}>{text.review}</StudioTitle>
              {approved ? (
                <form action={socialFormAction}>
                  <PostActionFields post={post} returnTo={returnTo} intent="approve" />
                  <input type="hidden" name="assetId" value={approved.id} />
                  <SocialSubmit tone="primary" className="w-full"><Check size={16} aria-hidden="true" />{text.approve} · v{approved.version}</SocialSubmit>
                </form>
              ) : <p className="text-sm text-ozora-cream/70">{text.noApproval}</p>}
              <form action={socialFormAction} className="space-y-3">
                <PostActionFields post={post} returnTo={returnTo} intent="changes" />
                <label className={fieldLabel}>{text.note}<input name="note" className={socialField} /></label>
                <SocialSubmit className="w-full">{text.changes}</SocialSubmit>
              </form>
            </section>
          ) : null}
          {admin || post.liveUrl ? (
            <section className={`${socialPanel} space-y-3`}>
              <StudioTitle step={studioStep(admin ? 4 : 3)}>{text.publish}</StudioTitle>
              {admin ? (
                <form action={socialFormAction} className="space-y-3">
                  <PostActionFields post={post} returnTo={returnTo} intent="posted" />
                  <p className="text-sm text-ozora-cream/70">{text.publishHint}</p>
                  <label className={fieldLabel}>{text.live}<input key={post.liveUrl} name="liveUrl" inputMode="url" defaultValue={post.liveUrl ?? ''} className={socialField} /></label>
                  <SocialSubmit tone="coral" className="w-full">{text.posted}</SocialSubmit>
                </form>
              ) : null}
              {post.liveUrl ? <SocialExternalLink href={post.liveUrl}>{text.openPost}</SocialExternalLink> : null}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PressKitForm({ artistId }: { artistId: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const [state, action] = useActionState(saveBriefPressKitAction.bind(null, artistId), 'idle');
  return (
    <form action={action} className="mt-5 space-y-3 border-t border-white/10 pt-4">
      <label className={fieldLabel}>{text.newKit}
        <span className="block text-xs font-normal text-ozora-cream/70">{text.kitHint}</span>
        <input type="url" name="pressKit" required placeholder="https://" className={socialField} />
      </label>
      <SocialSubmit className="w-full sm:w-auto">{text.saveKit}</SocialSubmit>
      {state === 'saved' ? <p role="status" className="text-sm text-ozora-turquoise">{text.kitSaved}</p> : null}
      {state === 'invalid' || state === 'failed' ? <p role="alert" className="text-sm text-ozora-coral">{state === 'invalid' ? text.invalidKit : text.kitFailed}</p> : null}
    </form>
  );
}

function PostActionFields({ post, returnTo, intent }: { post: SocialPost; returnTo: string; intent?: string }) {
  return (
    <>
      {intent ? <input type="hidden" name="intent" value={intent} /> : null}
      <input type="hidden" name="id" value={post.id} />
      {intent !== 'upload' ? <input type="hidden" name="version" value={post.version} /> : null}
      <input type="hidden" name="returnTo" value={returnTo} />
    </>
  );
}

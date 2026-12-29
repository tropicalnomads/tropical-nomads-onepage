'use client';

import { ArrowUpRight, CalendarDays, Check, ChevronDown, Copy, FileImage, Images, ListChecks, UserRound } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { liveUrlFromChannelPosts, socialAccountHandle, socialChannels, type SocialArtFormat, type SocialChannel, type SocialChannelPostStatus, type SocialDesigner, type SocialPost } from 'tropical-nomads-shared';
import { fieldClass } from '@web/components/ui/field';
import { useLanguage } from '@web/i18n/provider';
import { saveBriefPressKitAction } from '../social-actions';
import { socialImageAccept, socialMotionAccept } from '../social-artwork';
import { AdminLink } from './AdminLink';
import { PendingIcon } from './AdminPending';
import { CaptionAssist } from './CaptionAssist';
import { ArtDownload, ArtPreview, ArtUploadCard, artFormatOf, latestArt, publishArt, type BriefAsset } from './PostArt';
import styles from './PostBrief.module.css';
import { PostBriefFields } from './PostBriefFields';
import { PostBriefTabLink, PostBriefTabs } from './PostBriefTabs';
import { PostReminders } from './PostReminders';
import { PostReview } from './PostReview';
import { ReviewFeedback } from './ReviewFeedback';
import { ShareSocialPost } from './ShareSocialPost';
import { DeleteSocialPostButton } from './DeleteSocialPost';
import { ExportSocialPostButton } from './ExportSocialPost';
import { PostFormat, SocialExternalLink, SocialForm, SocialFormNotice, SocialStatus, SocialSubmit, socialAction, socialField, socialFocus, socialHero } from './SocialUI';

const copy = {
  en: {
    brief: 'Post', caption: 'Description', copy: 'Copy description', copyShort: 'Copy', download: 'Download', upload: 'Upload',
    posted: 'Mark as posted', skip: 'Skip', restore: 'Restore this version',
    live: 'Live link', press: 'Press kit', missing: 'Press kit missing or private',
    channelPosted: 'Posted', channelSkipped: 'Skipped', channelPending: 'Waiting', channelUndo: 'Undo',
    markScheduled: 'Mark as scheduled', undoScheduled: 'Undo scheduled',
    channelScheduled: 'Scheduled', legacyScheduled: 'Previously marked Scheduled without a channel.',
    save: 'Save post', saving: 'Saving…', saved: 'Post saved.', restoring: 'Restoring…', restored: 'Artwork version restored.', versions: 'Art versions',
    unassigned: 'Unassigned',
    studio: 'Design studio', openPress: 'Open press kit', artwork: 'Artwork',
    postArt: 'Post size', storyArt: 'Story size', motionArt: 'Motion',
    postHint: 'JPEG, PNG, WebP, or iPhone HEIC. Feed size, 4:5 or 1:1.',
    storyHint: 'JPEG, PNG, WebP, or iPhone HEIC. Story size, 9:16.',
    motionHint: 'Optional MP4 for a motion post or story.',
    noArt: 'No artwork uploaded yet.', approvedArt: 'Approved version', review: 'Review', publish: 'Publish',
    captionPlaceholder: 'Write the description that will go with this post…', artworkHint: 'Upload the post and story sizes. Motion is optional.',
    publishHint: 'Copy the post content, download the artwork, and log where it went live.',
    addArtwork: 'Add artwork', selectChannel: 'Choose a platform',
    readyCaption: 'Final description', missingArt: 'This size is not uploaded yet.',
    postingDetails: 'Posting details', postingAccount: 'Posting account', collabAccounts: 'Collab accounts', tags: 'Tags',
    copyAccount: 'Copy account', copyCollabs: 'Copy collabs', copyTags: 'Copy tags',
    noCollabs: 'No collab accounts.', noTags: 'No tags in the description.', track: 'Suggested track',
    none: 'None set', noCaption: 'No description saved yet.', copyDetailError: 'Couldn’t copy automatically. Copy the selected text manually.',
    publishArt: 'Artwork downloads', channelHint: 'These controls only record what you do on each platform. Posted and Skipped count as done.',
    channelProgress: (done: number, total: number) => `${done} of ${total} done`,
    openPost: 'Open live post', copied: 'Copied', copying: 'Copying…', copyError: 'Couldn’t copy the description. You can select and copy it manually.',
    captionAlt: 'Second-language description', channels: 'Publication channels',
    newKit: 'New press-kit URL', kitHint: 'Replace a private or outdated link with a shareable HTTPS URL.',
    saveKit: 'Save press-kit link', kitSaved: 'Press-kit link saved.', invalidKit: 'Enter a valid HTTPS URL.',
    kitFailed: 'Couldn’t save the press-kit link. Try again.', noArtist: 'No artist profile is linked to this post.',
  },
  pt: {
    brief: 'Post', caption: 'Descrição', copy: 'Copiar descrição', copyShort: 'Copiar', download: 'Descarregar', upload: 'Enviar',
    posted: 'Marcar como publicado', skip: 'Saltar', restore: 'Restaurar esta versão',
    live: 'Link publicado', press: 'Press kit', missing: 'Press kit em falta ou privado',
    channelPosted: 'Publicado', channelSkipped: 'Saltado', channelPending: 'Em espera', channelUndo: 'Desfazer',
    markScheduled: 'Marcar como agendado', undoScheduled: 'Desfazer agendamento',
    channelScheduled: 'Agendado', legacyScheduled: 'Anteriormente marcado como agendado sem indicar o canal.',
    save: 'Guardar post', saving: 'A guardar…', saved: 'Post guardado.', restoring: 'A restaurar…', restored: 'Versão da arte restaurada.', versions: 'Versões da arte',
    unassigned: 'Sem designer',
    studio: 'Estúdio de design', openPress: 'Abrir press kit', artwork: 'Arte',
    postArt: 'Tamanho post', storyArt: 'Tamanho story', motionArt: 'Motion',
    postHint: 'JPEG, PNG, WebP ou HEIC do iPhone. Tamanho de feed, 4:5 ou 1:1.',
    storyHint: 'JPEG, PNG, WebP ou HEIC do iPhone. Tamanho de story, 9:16.',
    motionHint: 'MP4 opcional para um post ou story em movimento.',
    noArt: 'Ainda não foi enviada nenhuma arte.', approvedArt: 'Versão aprovada', review: 'Revisão', publish: 'Publicação',
    captionPlaceholder: 'Escreve a descrição que vai acompanhar este post…', artworkHint: 'Envia os tamanhos de post e story. O motion é opcional.',
    publishHint: 'Copia o conteúdo, descarrega a arte e regista onde o post foi publicado.',
    addArtwork: 'Adicionar arte', selectChannel: 'Escolher plataforma',
    readyCaption: 'Descrição final', missingArt: 'Este tamanho ainda não foi enviado.',
    postingDetails: 'Detalhes da publicação', postingAccount: 'Conta de publicação', collabAccounts: 'Contas em colaboração', tags: 'Tags',
    copyAccount: 'Copiar conta', copyCollabs: 'Copiar colaborações', copyTags: 'Copiar tags',
    noCollabs: 'Sem contas em colaboração.', noTags: 'A descrição não tem tags.', track: 'Faixa sugerida',
    none: 'Não definida', noCaption: 'Ainda não há uma descrição guardada.', copyDetailError: 'Não foi possível copiar automaticamente. Copia o texto selecionado manualmente.',
    publishArt: 'Descarregar arte', channelHint: 'Estes controlos só registam o que fazes em cada plataforma. Só os canais publicados ou saltados contam como concluídos.',
    channelProgress: (done: number, total: number) => `${done} de ${total} concluídos`,
    openPost: 'Abrir post publicado', copied: 'Copiado', copying: 'A copiar…', copyError: 'Não foi possível copiar a descrição. Podes selecioná-la e copiá-la manualmente.',
    captionAlt: 'Descrição noutro idioma', channels: 'Canais de publicação',
    newKit: 'Novo URL do press kit', kitHint: 'Substitui um link privado ou desatualizado por um URL HTTPS partilhável.',
    saveKit: 'Guardar link do press kit', kitSaved: 'Link do press kit guardado.', invalidKit: 'Introduz um URL HTTPS válido.',
    kitFailed: 'Não foi possível guardar o link. Tenta novamente.', noArtist: 'Nenhum perfil de artista está associado a este post.',
  },
} as const;

function BriefSectionHeading({ title, hint, actions }: { title: string; hint?: string | undefined; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-display text-xl font-bold text-ozora-cream sm:text-2xl">{title}</h2>
        {hint ? <p className="mt-1 text-sm text-ozora-cream/70">{hint}</p> : null}
      </div>
      {actions}
    </div>
  );
}

const fieldLabel = 'block min-w-0 space-y-1.5 text-sm font-semibold text-ozora-cream/85';
const utilityButton = `${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`;

function useClipboardWrite() {
  const [copying, setCopying] = useState(false);
  const locked = useRef(false);

  async function copy(value: string, onCopied: () => void, onError: () => void) {
    if (locked.current) return;
    locked.current = true;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(value);
      onCopied();
    } catch {
      onError();
    } finally {
      locked.current = false;
      setCopying(false);
    }
  }

  return { copying, copy };
}

export function PostBrief({
  post,
  assets,
  admin,
  viewerId,
  designers,
  event,
  parties,
  intercepted,
  artistId,
  pressKit,
  bio,
  bioPt,
}: {
  post: SocialPost;
  assets: { id: string; version: number; format?: string; contentType: string }[];
  admin: boolean;
  viewerId: string;
  designers: SocialDesigner[];
  event?: { id: string; title: string };
  parties?: readonly { id: string; title: string; date: string }[];
  intercepted?: boolean;
  artistId?: string;
  pressKit?: string;
  bio?: string;
  bioPt?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const artistBio = language === 'pt' ? bioPt || bio : bio || bioPt;
  const hasPressKitSection = Boolean(artistId || pressKit || bio || bioPt);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const { copying, copy: writeClipboard } = useClipboardWrite();
  const [caption, setCaption] = useState(post.caption);
  const latestCaption = useRef(post.caption);
  const captionField = useRef<HTMLTextAreaElement>(null);
  const briefAssets: BriefAsset[] = assets.map((asset) => ({ ...asset, format: artFormatOf(asset) }));
  const readyPost = publishArt(briefAssets, post, 'post');
  const readyStory = publishArt(briefAssets, post, 'story');
  const readyMotion = publishArt(briefAssets, post, 'motion');
  const latestPost = latestArt(briefAssets, 'post');
  const latestStory = latestArt(briefAssets, 'story');
  const latestMotion = latestArt(briefAssets, 'motion');
  const today = new Date().toISOString().slice(0, 10);
  function formatLabel(format: SocialArtFormat): string {
    switch (format) {
      case 'post':
        return text.postArt;
      case 'story':
        return text.storyArt;
      case 'motion':
        return text.motionArt;
      default: {
        const unexpected: never = format;
        return unexpected;
      }
    }
  }

  function copyCaption() {
    const value = caption;
    return writeClipboard(value, () => {
      if (latestCaption.current === value) setCopyState('copied');
    }, () => {
      if (latestCaption.current === value) {
        captionField.current?.focus();
        captionField.current?.select();
        setCopyState('error');
      }
    });
  }

  function updateCaption(value: string) {
    latestCaption.current = value;
    setCaption(value);
    setCopyState('idle');
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-3 px-3 py-3 sm:space-y-4 sm:px-7 sm:py-6">
      <header className={`${socialHero} !p-3 sm:!p-6`}>
        <p className="mb-2 hidden text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise sm:block">{text.studio} / {text.brief}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="min-w-0 break-words font-display text-2xl font-bold leading-tight tracking-tight text-ozora-cream sm:text-4xl">{post.name}</h1>
          <SocialStatus post={post} today={today} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/10 pt-2 text-sm text-ozora-cream/80 sm:mt-3 sm:gap-x-4 sm:gap-y-2 sm:pt-3">
          <span className="flex min-w-0 items-center gap-2"><CalendarDays size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" /><span className="break-words">{post.scheduledOn} · {post.hour} · {post.timezone}</span></span>
          <span className="inline-flex rounded-lg bg-white/10 px-2 py-1 text-xs font-bold text-ozora-cream"><PostFormat post={post} /></span>
          <span className="flex min-w-0 items-center gap-2 break-all"><UserRound size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />{post.designer || text.unassigned}</span>
          {event ? (admin ? <AdminLink href={`/admin/events/${encodeURIComponent(event.id)}?part=social`} className={`inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold text-ozora-turquoise hover:bg-white/5 ${socialFocus}`}>{event.title}<ArrowUpRight size={14} className="shrink-0" aria-hidden="true" /></AdminLink> : <span>{event.title}</span>) : <span>{language === 'pt' ? 'Geral · sem festa' : 'General · no party'}</span>}
          <div className="flex w-full flex-wrap gap-2 sm:contents">
            <ExportSocialPostButton post={post} />
            {admin ? <DeleteSocialPostButton post={post} afterDelete={intercepted ? 'back' : 'social'} /> : null}
          </div>
        </div>
      </header>
      {admin ? <PostReminders key={`${post.id}:${post.version}`} postId={post.id} /> : null}
      {!admin ? <ReviewFeedback post={post} /> : null}
      <PostBriefTabs label={text.brief} labels={text} panels={{
        caption: (
          <>
            <SocialForm key={post.id} revision={post.version} className={`${styles.form} space-y-3 sm:space-y-4`} onInvalid={(event) => {
              const details = (event.target as HTMLElement).closest('details');
              if (details) details.open = true;
            }}>
              <PostActionFields post={post} />
              <PostBriefFields post={post} designers={designers} admin={admin} parties={parties ?? []} today={today}>
                <section className="space-y-2" aria-label={text.caption}>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-ozora-cream sm:text-2xl">{text.caption}</h2>
                    <button type="button" aria-label={copyState === 'copied' ? text.copied : text.copy}
                      disabled={!caption.trim() || copying} onClick={() => void copyCaption()} className={utilityButton}>
                      <PendingIcon pending={copying} label={text.copying}>{copyState === 'copied' ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}</PendingIcon>
                      {copyState === 'copied' ? text.copied : <><span className="sm:hidden">{text.copyShort}</span><span className="hidden sm:inline">{text.copy}</span></>}
                    </button>
                  </div>
                  <span className="sr-only" role="status">{copyState === 'copied' ? text.copied : ''}</span>
                  {copyState === 'error' ? <p role="alert" className="text-sm text-ozora-coral">{text.copyError}</p> : null}
                  <textarea ref={captionField} aria-label={text.caption} name="caption" value={caption}
                    onChange={(event) => updateCaption(event.target.value)} rows={9}
                    placeholder={text.captionPlaceholder} className={`${socialField} block min-w-0 resize-y leading-relaxed max-sm:h-[clamp(9rem,26dvh,12rem)] max-sm:px-3 max-sm:py-2.5`} />
                  <CaptionAssist
                    postId={post.id}
                    caption={caption}
                    language={post.timezone.includes('Sao_Paulo') ? 'pt' : 'en'}
                    onCaption={(value, original) => {
                      if (latestCaption.current !== original) return false;
                      updateCaption(value);
                      return true;
                    }}
                    {...(event?.title ? { eventTitle: event.title } : {})}
                    {...(artistBio ? { artistBio } : {})}
                  />
                </section>
              </PostBriefFields>
              <footer className={`tn-form-actions ${styles.saveBar} flex flex-wrap items-center justify-end gap-2`}>
                <SocialFormNotice saved={text.saved} />
                <SocialSubmit name="intent" value="save-post" tone="primary" pendingLabel={text.saving} className="w-full sm:w-auto">{text.save}</SocialSubmit>
              </footer>
            </SocialForm>
            {hasPressKitSection ? (
              <details className="group rounded-xl border border-white/10 bg-white/5 px-3">
                <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-bold text-ozora-cream [&::-webkit-details-marker]:hidden ${socialFocus}`}>
                  <FileImage size={16} className="text-ozora-turquoise" aria-hidden="true" />{text.press}
                  <ChevronDown size={16} className="ml-auto group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="space-y-3 border-t border-white/10 py-3">
                  {pressKit ? <SocialExternalLink href={pressKit}>{text.openPress}</SocialExternalLink> : <p className="text-sm text-ozora-coral">{text.missing}</p>}
                  {artistBio ? <p className="whitespace-pre-line break-words text-sm leading-relaxed text-ozora-cream/80">{artistBio}</p> : null}
                  {admin && (artistId ? <PressKitForm artistId={artistId} /> : <p className="text-sm text-ozora-cream/65">{text.noArtist}</p>)}
                </div>
              </details>
            ) : null}
          </>
        ),
        artwork: (
          <>
            <BriefSectionHeading title={text.artwork} hint={text.artworkHint} />
            <div className="grid gap-3 lg:grid-cols-2">
              <ArtUploadCard post={post} format="post" title={text.postArt} hint={text.postHint} accept={socialImageAccept} uploadLabel={`${text.upload} ${text.postArt}`} {...(latestPost ? { current: latestPost } : {})} />
              <ArtUploadCard post={post} format="story" title={text.storyArt} hint={text.storyHint} accept={socialImageAccept} uploadLabel={`${text.upload} ${text.storyArt}`} {...(latestStory ? { current: latestStory } : {})} />
            </div>
            <ArtUploadCard post={post} format="motion" title={text.motionArt} hint={text.motionHint} accept={socialMotionAccept} uploadLabel={`${text.upload} ${text.motionArt}`} {...(latestMotion ? { current: latestMotion } : {})} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ozora-cream"><Images size={16} className="text-ozora-turquoise" aria-hidden="true" />{text.versions}<span className="rounded-md bg-white/10 px-1.5 py-0.5 text-xs tabular-nums">{briefAssets.length}</span></h3>
            </div>
            {briefAssets.length ? (
              <div className="space-y-4">
                {(['post', 'story', 'motion'] as const).map((format) => {
                  const versions = briefAssets.filter((asset) => asset.format === format).sort((left, right) => right.version - left.version);
                  if (!versions.length) return null;
                  return (
                    <section key={format} className="space-y-2">
                      <h4 className="text-sm font-bold text-ozora-cream">{formatLabel(format)}</h4>
                      <ul className="space-y-2">
                        {versions.map((asset) => (
                          <li key={asset.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-ozora-cream">
                            <ArtPreview asset={asset} alt={`${formatLabel(format)} v${asset.version}`} format={format} size="thumb" />
                            <div className="min-w-0 flex-1">
                              <p className="font-bold">v{asset.version} <span className="text-xs font-normal text-ozora-cream/65">· {asset.contentType}</span></p>
                              {asset.id === post.approvedAssetId || asset.id === post.approvedStoryAssetId || asset.id === post.approvedMotionAssetId ? <p className="text-xs font-semibold text-ozora-turquoise">{text.approvedArt}</p> : null}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <ArtDownload asset={asset} name={`${post.name}-${format}-v${asset.version}`} label={text.download} />
                              {admin ? (
                                <SocialForm revision={post.version}>
                                  <PostActionFields post={post} intent="restore" />
                                  <input type="hidden" name="assetId" value={asset.id} />
                                  <SocialSubmit pendingLabel={text.restoring}>{text.restore}</SocialSubmit>
                                  <SocialFormNotice saved={text.restored} className="mt-1 empty:mt-0" />
                                </SocialForm>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            ) : <p className="rounded-xl border border-dashed border-white/15 p-3 text-sm text-ozora-cream/70">{text.noArt}</p>}
          </>
        ),
        review: admin ? <PostReview post={post} assets={briefAssets} viewerId={viewerId} /> : null,
        publish: admin || post.liveUrl || post.status === 'posted' || Boolean(liveUrlFromChannelPosts(post.channelPosts)) ? (
          <div className="flex min-w-0 flex-col gap-4">
            <BriefSectionHeading title={text.publish} hint={admin ? text.publishHint : undefined} actions={
              <div className="flex min-w-0 flex-wrap gap-2">
                {admin && (!readyPost || !readyStory) ? <PostBriefTabLink postId={post.id} tab="artwork" className={utilityButton}><FileImage size={16} aria-hidden="true" />{text.addArtwork}</PostBriefTabLink> : null}
                <ExportSocialPostButton post={post} />
                {(post.liveUrl || liveUrlFromChannelPosts(post.channelPosts)) ? <SocialExternalLink href={post.liveUrl || liveUrlFromChannelPosts(post.channelPosts) || ''}>{text.openPost}</SocialExternalLink> : null}
              </div>
            } />
            <ShareSocialPost key={post.id} postId={post.id} />
            <ChannelPublishList post={post} text={text} editable={admin} />
            <PublishReady
              key={post.version}
              post={post}
              text={text}
              readyPost={readyPost}
              readyStory={readyStory}
              readyMotion={readyMotion}
              formatLabel={formatLabel}
            />
          </div>
        ) : null,
      }} />
    </div>
  );
}

function PressKitForm({ artistId }: { artistId: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  return (
    <SocialForm action={saveBriefPressKitAction.bind(null, artistId)} className="mt-5 space-y-3 border-t border-white/10 pt-4">
      <label className={fieldLabel}>{text.newKit}
        <span className="block text-xs font-normal text-ozora-cream/70">{text.kitHint}</span>
        <input type="url" name="pressKit" required placeholder="https://" className={socialField} />
      </label>
      <SocialSubmit pendingLabel={text.saving} className="w-full sm:w-auto">{text.saveKit}</SocialSubmit>
      <SocialFormNotice saved={text.kitSaved} invalid={text.invalidKit} failed={text.kitFailed} />
    </SocialForm>
  );
}

function channelLabel(channel: SocialChannel): string {
  switch (channel) {
    case 'instagram':
      return 'Instagram';
    case 'facebook':
      return 'Facebook';
    case 'whatsapp':
      return 'WhatsApp';
    case 'youtube':
      return 'YouTube';
    case 'tiktok':
      return 'TikTok';
    default: {
      const unexpected: never = channel;
      return unexpected;
    }
  }
}

function captionTags(caption: string): string[] {
  return [...new Set(caption.match(/#[\p{L}\p{N}_]+/gu) ?? [])];
}

function accountHandles(values: readonly string[]): string[] {
  return values.map((value) => socialAccountHandle(value)).filter((value) => value !== '');
}

function PublishReady({
  post,
  text,
  readyPost,
  readyStory,
  readyMotion,
  formatLabel,
}: {
  post: SocialPost;
  text: typeof copy.en | typeof copy.pt;
  readyPost?: BriefAsset;
  readyStory?: BriefAsset;
  readyMotion?: BriefAsset;
  formatLabel: (format: SocialArtFormat) => string;
}) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const { copying, copy: writeClipboard } = useClipboardWrite();
  const captionField = useRef<HTMLTextAreaElement>(null);
  const accounts = accountHandles(post.accounts);
  const collabs = accountHandles(post.collabAccounts);
  const tags = captionTags(post.caption);
  function copyCaption() {
    return writeClipboard(post.caption, () => setCopyState('copied'), () => {
      captionField.current?.focus();
      captionField.current?.select();
      setCopyState('error');
    });
  }
  return (
    <>
      <section className="min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
        <div className="space-y-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-ozora-cream">{text.readyCaption}</h3>
            <button type="button" disabled={!post.caption.trim() || copying} onClick={() => void copyCaption()} className={`${socialAction} border-transparent bg-ozora-turquoise text-ozora-ink hover:bg-ozora-cream`}>
              <PendingIcon pending={copying} label={text.copying}>{copyState === 'copied' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}</PendingIcon>
              <span aria-live="polite">{copyState === 'copied' ? text.copied : text.copy}</span>
            </button>
          </div>
          {copyState === 'error' ? <p role="alert" className="text-sm text-ozora-coral">{text.copyError}</p> : null}
          <textarea ref={captionField} readOnly aria-label={text.readyCaption} value={post.caption} placeholder={text.noCaption} rows={7} className={`${socialField} block resize-y py-3 leading-relaxed`} />
          {post.captionAlt ? (
            <details className="rounded-xl border border-white/10">
              <summary className={`cursor-pointer rounded-xl px-3 py-2 text-sm font-semibold text-ozora-cream/85 ${socialFocus}`}>{text.captionAlt}</summary>
              <textarea readOnly aria-label={text.captionAlt} value={post.captionAlt} rows={4} className={`${socialField} block resize-y py-3 leading-relaxed`} />
            </details>
          ) : null}
        </div>
        <PublishDetails text={text} track={post.track} accounts={accounts} collabs={collabs} tags={tags} />
      </section>
      <section className="space-y-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-ozora-cream"><Images size={17} className="text-ozora-turquoise" aria-hidden="true" />{text.publishArt}</h3>
        <div className={`grid gap-3 sm:grid-cols-2 ${readyMotion ? 'lg:grid-cols-3' : ''}`}>
          {([
            ['post', readyPost],
            ['story', readyStory],
            ['motion', readyMotion],
          ] as const).map(([format, asset]) => (
            asset || format !== 'motion' ? (
              <section key={format} className="min-w-0 space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-ozora-cream">{formatLabel(format)}</h4>
                  {asset ? <ArtDownload asset={asset} name={`${post.name}-${format}-v${asset.version}`} label={text.download} /> : null}
                </div>
                {asset ? <ArtPreview asset={asset} alt={formatLabel(format)} format={format} /> : <p className="rounded-lg border border-dashed border-white/15 p-3 text-sm text-ozora-cream/70">{text.missingArt}</p>}
              </section>
            ) : null
          ))}
        </div>
      </section>
    </>
  );
}

function PublishDetails({ text, track, accounts, collabs, tags }: {
  text: typeof copy.en | typeof copy.pt;
  track?: string | undefined;
  accounts: readonly string[];
  collabs: readonly string[];
  tags: readonly string[];
}) {
  return (
    <section className="space-y-2 border-t border-white/10 px-3 py-3 sm:px-4">
      <h3 className="text-sm font-bold text-ozora-cream">{text.postingDetails}</h3>
      <dl className="divide-y divide-white/10">
        <PublishCopyRow label={text.postingAccount} value={accounts.join(' ')} empty={text.none} copyLabel={text.copyAccount} text={text} />
        <PublishCopyRow label={text.collabAccounts} value={collabs.join(' ')} empty={text.noCollabs} copyLabel={text.copyCollabs} text={text} />
        <PublishCopyRow label={text.tags} value={tags.join(' ')} empty={text.noTags} copyLabel={text.copyTags} text={text} />
        {track ? <PublishCopyRow label={text.track} value={track} /> : null}
      </dl>
    </section>
  );
}

function PublishCopyRow({ label, value, empty, copyLabel, text }: {
  label: string; value: string; empty?: string; copyLabel?: string; text?: typeof copy.en | typeof copy.pt;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');
  const { copying, copy: writeClipboard } = useClipboardWrite();
  const valueRef = useRef<HTMLSpanElement>(null);
  function copyValue() {
    return writeClipboard(value, () => setState('copied'), () => {
      const selection = window.getSelection();
      if (selection && valueRef.current) {
        const range = document.createRange();
        range.selectNodeContents(valueRef.current);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setState('error');
    });
  }
  return (
    <div className="grid min-w-0 gap-x-3 py-1.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-baseline">
      <dt className="text-xs font-semibold text-ozora-cream/65">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-sm">
        <div className="min-w-0 flex-1">
          <span ref={valueRef} className={`[overflow-wrap:anywhere] ${value ? 'text-ozora-cream' : 'text-ozora-cream/60'}`}>{value || empty}</span>
          {state === 'error' && text ? <p role="alert" className="mt-1 text-xs text-ozora-coral">{text.copyDetailError}</p> : null}
          <span className="sr-only" aria-live="polite">{state === 'copied' ? text?.copied : ''}</span>
        </div>
        {value && copyLabel ? (
          <button type="button" disabled={copying} aria-label={copyLabel} title={state === 'copied' ? text?.copied : copyLabel} onClick={() => void copyValue()} className={`inline-grid size-11 shrink-0 place-items-center rounded-lg hover:bg-white/10 ${socialFocus} ${state === 'copied' ? 'text-ozora-turquoise' : 'text-ozora-cream/70'}`}>
            <PendingIcon pending={copying} {...(text ? { label: text.copying } : {})}>{state === 'copied' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}</PendingIcon>
          </button>
        ) : null}
      </dd>
    </div>
  );
}

function channelStateLabel(status: SocialChannelPostStatus | undefined, text: typeof copy.en | typeof copy.pt): string {
  switch (status) {
    case 'scheduled':
      return text.channelScheduled;
    case 'posted':
      return text.channelPosted;
    case 'skipped':
      return text.channelSkipped;
    case undefined:
      return text.channelPending;
    default: {
      const unexpected: never = status;
      return unexpected;
    }
  }
}

function ChannelPublishList({ post, text, editable }: { post: SocialPost; text: typeof copy.en | typeof copy.pt; editable: boolean }) {
  const [selected, setSelected] = useState<SocialChannel>(socialChannels[0]);
  const groupId = useId();
  const legacyUrl = post.liveUrl !== liveUrlFromChannelPosts(post.channelPosts) ? post.liveUrl : undefined;
  const completed = socialChannels.filter((channel) => {
    const status = post.channelPosts?.[channel]?.status;
    return status === 'posted' || status === 'skipped';
  }).length;
  const canSchedule = editable && post.status !== 'posted' && post.status !== 'skipped';
  return (
    <section className="min-w-0 space-y-3 [container-type:inline-size]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-ozora-cream"><ListChecks size={17} className="text-ozora-turquoise" aria-hidden="true" />{text.channels}</h3>
        <span className="rounded-full bg-ozora-turquoise/10 px-2.5 py-1 text-xs font-semibold text-ozora-turquoise">{text.channelProgress(completed, socialChannels.length)}</span>
      </div>
      {editable ? <p className="text-sm text-ozora-cream/70">{text.channelHint}</p> : null}
      {canSchedule && post.publicationScheduled ? (
        <SocialForm revision={post.version} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 px-3 py-2">
          <PostActionFields post={post} intent="clear-legacy-scheduled" />
          <p className="text-sm text-ozora-cream/75">{text.legacyScheduled}</p>
          <SocialSubmit pendingLabel={text.saving}>{text.undoScheduled}</SocialSubmit>
          <SocialFormNotice />
        </SocialForm>
      ) : null}
      <div role="group" aria-label={text.selectChannel} className="grid grid-cols-2 gap-2 [@container_(min-width:36rem)]:hidden">
        {socialChannels.map((channel) => {
          const state = post.channelPosts?.[channel]?.status;
          return (
            <button key={channel} type="button" aria-pressed={selected === channel} aria-controls={`${groupId}-${channel}`}
              className={`min-h-12 min-w-0 rounded-xl border px-2 py-1.5 text-left ${socialFocus} ${selected === channel ? 'border-ozora-turquoise/65 bg-ozora-turquoise/15' : 'border-white/15 bg-white/5 hover:bg-white/10'}`}
              onClick={() => setSelected(channel)}>
              <span className="block text-sm font-bold text-ozora-cream [overflow-wrap:anywhere]">{channelLabel(channel)}</span>
              <span className={`block text-xs ${state === 'posted' ? 'text-ozora-turquoise' : state === 'scheduled' ? 'text-ozora-yellow' : 'text-ozora-cream/75'}`}>{channelStateLabel(state, text)}</span>
            </button>
          );
        })}
      </div>
      <div className="rounded-xl border border-white/10 bg-white/[0.03] [@container_(min-width:36rem)]:divide-y [@container_(min-width:36rem)]:divide-white/10">
        {socialChannels.map((channel) => {
          const label = channelLabel(channel);
          const entry = post.channelPosts?.[channel];
          const settled = entry?.status === 'posted' || entry?.status === 'skipped';
          const url = entry?.url ?? (!entry && channel === 'instagram' ? legacyUrl : undefined);
          return (
            <SocialForm key={channel} id={`${groupId}-${channel}`} revision={post.version} aria-label={label}
              className={`${selected === channel ? 'grid' : 'hidden'} min-w-0 items-center gap-x-3 gap-y-3 p-3 [@container_(min-width:36rem)]:grid [@container_(min-width:36rem)]:grid-cols-[10rem_minmax(0,1fr)]`}>
              <PostActionFields post={post} />
              <input type="hidden" name="channel" value={channel} />
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h4 className="text-sm font-bold text-ozora-cream">{label}</h4>
                <span className={`whitespace-nowrap rounded-lg px-1.5 py-0.5 text-xs font-bold ${entry?.status === 'posted' ? 'bg-ozora-turquoise/15 text-ozora-turquoise' : entry?.status === 'scheduled' ? 'bg-ozora-yellow/15 text-ozora-yellow' : 'bg-white/10 text-ozora-cream/75'}`}>{channelStateLabel(entry?.status, text)}</span>
                {url ? <SocialExternalLink href={url} iconOnly>{`${text.openPost}: ${label}`}</SocialExternalLink> : null}
              </div>
              {editable && settled ? (
                <SocialSubmit name="intent" value="channel-undo" pendingLabel={text.saving} aria-label={`${text.channelUndo} ${channelStateLabel(entry.status, text)}: ${label}`} className="[@container_(min-width:36rem)]:justify-self-end">{text.channelUndo}</SocialSubmit>
              ) : editable ? (
                <div className="grid min-w-0 grid-cols-2 items-end gap-2 [@container_(min-width:36rem)]:flex [@container_(min-width:36rem)]:flex-wrap">
                  <label className="col-span-2 min-w-0 space-y-1 text-sm font-semibold text-ozora-cream [@container_(min-width:36rem)]:flex-[1_1_9rem]">
                    <span className="[@container_(min-width:36rem)]:sr-only">{text.live}</span>
                    <input aria-label={`${text.live}: ${label}`} name="liveUrl" type="url" inputMode="url" autoCapitalize="none" spellCheck={false} required pattern="https://.*" defaultValue={url ?? ''} placeholder="https://" className={`${fieldClass} block min-h-11 w-full min-w-0 px-2 py-2 text-base`} />
                  </label>
                  <SocialSubmit name="intent" value="channel-posted" pendingLabel={text.saving} tone="coral" className="col-span-2 min-w-0" aria-label={`${text.posted}: ${label}`}>{text.posted}</SocialSubmit>
                  {canSchedule && !entry ? <SocialSubmit name="intent" value="channel-scheduled" pendingLabel={text.saving} className="min-w-0" formNoValidate aria-label={`${text.markScheduled}: ${label}`}>{text.markScheduled}</SocialSubmit> : null}
                  {entry?.status === 'scheduled' ? <SocialSubmit name="intent" value="channel-undo" pendingLabel={text.saving} className="min-w-0" formNoValidate aria-label={`${text.undoScheduled}: ${label}`}>{text.undoScheduled}</SocialSubmit> : null}
                  <SocialSubmit name="intent" value="channel-skipped" pendingLabel={text.saving} className="min-w-0" formNoValidate aria-label={`${text.skip}: ${label}`}>{text.skip}</SocialSubmit>
                </div>
              ) : null}
              <SocialFormNotice />
            </SocialForm>
          );
        })}
      </div>
    </section>
  );
}

function PostActionFields({ post, intent }: { post: SocialPost; intent?: string }) {
  return (
    <>
      {intent ? <input type="hidden" name="intent" value={intent} /> : null}
      <input type="hidden" name="id" value={post.id} />
      <input type="hidden" name="version" value={post.version} />
    </>
  );
}

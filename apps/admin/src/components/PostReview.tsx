'use client';

import { ArrowRight, Check, ChevronDown, ExternalLink, FileImage, MessageSquare, ShieldCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { socialReviewFeedbackLimit, type SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { reviewSocialArtAction } from '../social-actions';
import { ArtDownload, artHref, latestArt, publishArt, type BriefAsset } from './PostArt';
import { PostBriefTabLink } from './PostBriefTabs';
import { ReviewFeedback } from './ReviewFeedback';
import { SocialForm, SocialFormNotice, SocialSubmit, socialAction, socialField, socialFocus } from './SocialUI';

const copy = {
  en: {
    title: 'Review artwork', intro: 'Check the artwork and saved description before publishing.',
    post: 'Feed post', story: 'Story', motion: 'Motion', optional: 'Optional',
    waiting: 'Waiting for artwork', ready: 'Ready to review', approved: 'Artwork approved',
    posted: 'Published · review locked', changesRequested: 'Changes requested', approvedVersion: 'Approved',
    missing: 'Not uploaded yet', missingRequired: 'Both the feed post and story are needed to approve.',
    open: 'Open original', download: 'Download', artwork: 'Go to Artwork', publish: 'Go to Publish',
    caption: 'Saved description', captionAlt: 'Second-language description', noCaption: 'No description saved yet.',
    feedback: 'Feedback for the designer',
    feedbackHint: 'Say what needs to change and which format it applies to.',
    unsent: 'Send or clear your draft feedback before approving.',
    send: 'Request changes', approve: 'Approve artwork', invalid: 'Enter feedback before requesting changes.',
    sending: 'Sending…', approving: 'Approving…', saved: 'Review saved.',
    failed: 'The review couldn’t be saved. If the post changed in another tab, reload and review the latest version.',
  },
  pt: {
    title: 'Rever arte', intro: 'Verifica a arte e a descrição guardada antes de publicar.',
    post: 'Post do feed', story: 'Story', motion: 'Motion', optional: 'Opcional',
    waiting: 'A aguardar arte', ready: 'Pronto para revisão', approved: 'Arte aprovada',
    posted: 'Publicado · revisão bloqueada', changesRequested: 'Alterações pedidas', approvedVersion: 'Aprovado',
    missing: 'Ainda não enviado', missingRequired: 'O post do feed e a story são necessários para aprovar.',
    open: 'Abrir original', download: 'Descarregar', artwork: 'Ir para Arte', publish: 'Ir para Publicação',
    caption: 'Descrição guardada', captionAlt: 'Descrição noutro idioma', noCaption: 'Ainda não há uma descrição guardada.',
    feedback: 'Feedback para o designer',
    feedbackHint: 'Indica o que precisa de mudar e em que formato.',
    unsent: 'Envia ou limpa o feedback antes de aprovar.',
    send: 'Pedir alterações', approve: 'Aprovar arte', invalid: 'Escreve o feedback antes de pedir alterações.',
    sending: 'A enviar…', approving: 'A aprovar…', saved: 'Revisão guardada.',
    failed: 'Não foi possível guardar a revisão. Se o post mudou noutro separador, recarrega e revê a versão mais recente.',
  },
} as const;

const secondary = `${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`;

export function PostReview({ post, assets, viewerId }: { post: SocialPost; assets: readonly BriefAsset[]; viewerId: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const posted = post.status === 'posted';
  const feed = posted ? publishArt(assets, post, 'post') : latestArt(assets, 'post');
  const story = posted ? publishArt(assets, post, 'story') : latestArt(assets, 'story');
  const motion = posted ? publishArt(assets, post, 'motion') : latestArt(assets, 'motion');
  const canApprove = Boolean(feed && story);
  const approved = post.status === 'approved' && canApprove && feed?.id === post.approvedAssetId
    && story?.id === post.approvedStoryAssetId && motion?.id === post.approvedMotionAssetId;
  const status = posted ? text.posted : approved ? text.approved
    : post.status === 'changes_requested' ? text.changesRequested : canApprove ? text.ready : text.waiting;
  const formats = [
    { format: 'post', asset: feed, approvedId: post.approvedAssetId, label: text.post },
    { format: 'story', asset: story, approvedId: post.approvedStoryAssetId, label: text.story },
    { format: 'motion', asset: motion, approvedId: post.approvedMotionAssetId, label: text.motion },
  ] as const;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ozora-turquoise/15 text-ozora-turquoise"><ShieldCheck size={20} aria-hidden="true" /></span>
          <div>
            <h2 className="font-display text-xl font-bold text-ozora-cream sm:text-2xl">{text.title}</h2>
            <p className="mt-1 text-sm text-ozora-cream/70">{text.intro}</p>
          </div>
        </div>
        <span role="status" className={`rounded-full px-3 py-1 text-xs font-bold ${approved || posted ? 'bg-ozora-turquoise/15 text-ozora-turquoise' : 'bg-ozora-yellow/15 text-ozora-yellow'}`}>{status}</span>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {formats.map(({ format, asset, approvedId, label }) => (
          <section key={format} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-white/5">
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-1 px-3 py-2">
              <h3 className="text-sm font-bold text-ozora-cream">{label}</h3>
              <span className="text-xs text-ozora-cream/70">{asset ? `v${asset.version}` : format === 'motion' ? text.optional : null}</span>
            </div>
            {asset ? (
              <>
                <ReviewPreview asset={asset} label={label} openLabel={text.open} />
                <div className="flex flex-wrap items-center justify-between gap-1 px-2 py-2">
                  <ArtDownload asset={asset} name={`${post.name}-${format}-v${asset.version}`} label={text.download} />
                  {asset.id === approvedId ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-ozora-turquoise"><Check size={14} aria-hidden="true" />{text.approvedVersion}</span> : null}
                </div>
              </>
            ) : (
              <div className="grid min-h-20 flex-1 place-content-center justify-items-center gap-2 border-t border-white/10 bg-black/15 p-3 text-center text-xs text-ozora-cream/70 sm:min-h-32">
                <FileImage size={20} aria-hidden="true" />{text.missing}
              </div>
            )}
          </section>
        ))}
      </div>
      {!canApprove && !posted ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ozora-yellow/20 bg-ozora-yellow/5 px-3 py-2">
          <p className="text-sm text-ozora-cream/85">{text.missingRequired}</p>
          <PostBriefTabLink postId={post.id} tab="artwork" className={secondary}>{text.artwork}<ArrowRight size={15} aria-hidden="true" /></PostBriefTabLink>
        </div>
      ) : null}

      <details className="group rounded-xl border border-white/10 bg-white/5 px-3">
        <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-sm font-bold text-ozora-cream [&::-webkit-details-marker]:hidden ${socialFocus}`}>
          {text.caption}<ChevronDown size={16} className="group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-3 border-t border-white/10 py-3 text-sm text-ozora-cream/80">
          <p className="whitespace-pre-wrap break-words">{post.caption || text.noCaption}</p>
          {post.captionAlt ? <div><h3 className="mb-1 font-bold">{text.captionAlt}</h3><p className="whitespace-pre-wrap break-words">{post.captionAlt}</p></div> : null}
        </div>
      </details>

      <ReviewFeedback post={post} editorId={viewerId} />
      {!posted ? <ReviewDecision key={post.id} post={post} assets={{ feed, story, motion }} approved={approved} text={text} /> : null}
    </div>
  );
}

function ReviewPreview({ asset, label, openLabel }: { asset: BriefAsset; label: string; openLabel: string }) {
  const src = artHref(asset.id);
  const frame = 'h-48 w-full border-y border-white/10 bg-black/30 object-contain sm:h-52';
  if (asset.contentType.startsWith('video/')) {
    return <video src={src} controls playsInline preload="none" aria-label={`${label} · v${asset.version}`} className={frame} />;
  }
  return (
    <a href={src} target="_blank" rel="noreferrer" aria-label={`${openLabel}: ${label} · v${asset.version}`} className={`relative grid place-items-center ${frame} ${socialFocus}`}>
      {asset.contentType === 'application/pdf' ? <span className="font-bold text-ozora-cream">PDF · {openLabel}</span> : <img src={src} alt={label} loading="lazy" className="absolute inset-0 size-full object-contain" />}
      <span className="absolute right-2 top-2 rounded-md bg-black/75 p-2 text-white"><ExternalLink size={15} aria-hidden="true" /></span>
    </a>
  );
}

function ReviewDecision({ post, assets, approved, text }: {
  post: SocialPost;
  assets: Record<'feed' | 'story' | 'motion', BriefAsset | undefined>;
  approved: boolean;
  text: typeof copy.en | typeof copy.pt;
}) {
  const [note, setNote] = useState('');
  const noteHint = useId();
  const hasDraft = Boolean(note.trim());
  return (
    <SocialForm action={reviewSocialArtAction} revision={post.version} className="space-y-3"
      onSaved={(data) => setNote((current) => current === data.get('note') ? '' : current)}>
      <input type="hidden" name="id" value={post.id} />
      <input type="hidden" name="version" value={post.version} />
      <input type="hidden" name="assetId" value={assets.feed?.id ?? ''} />
      <input type="hidden" name="storyAssetId" value={assets.story?.id ?? ''} />
      <input type="hidden" name="motionAssetId" value={assets.motion?.id ?? ''} />
      <label className="block rounded-xl border border-white/10 bg-white/5 p-3">
        <span className="flex items-center gap-2 text-sm font-bold text-ozora-cream"><MessageSquare size={16} aria-hidden="true" />{text.feedback}</span>
        <textarea name="note" rows={3} required maxLength={socialReviewFeedbackLimit} value={note} onChange={(event) => setNote(event.target.value)} aria-describedby={noteHint} className={`${socialField} mt-2 resize-y`} />
      </label>
      <p id={noteHint} className="text-sm text-ozora-cream/70">{hasDraft && !approved && assets.feed && assets.story ? text.unsent : text.feedbackHint}</p>
      <SocialFormNotice saved={text.saved} invalid={text.invalid} failed={text.failed} />
      <footer className="tn-form-actions grid gap-2 sm:flex sm:justify-end">
        <SocialSubmit name="intent" value="changes" pendingLabel={text.sending} disabled={!hasDraft}>{text.send}</SocialSubmit>
        {approved ? <PostBriefTabLink postId={post.id} tab="publish" className={secondary}>{text.publish}<ArrowRight size={15} aria-hidden="true" /></PostBriefTabLink>
          : <SocialSubmit name="intent" value="approve" tone="primary" pendingLabel={text.approving} icon={<Check size={16} aria-hidden="true" />} formNoValidate disabled={!assets.feed || !assets.story || hasDraft}>{text.approve}</SocialSubmit>}
      </footer>
    </SocialForm>
  );
}

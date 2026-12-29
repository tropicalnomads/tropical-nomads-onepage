'use client';

import { MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { socialReviewFeedbackLimit, type SocialPost, type SocialReviewFeedback } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { changeReviewFeedbackAction } from '../social-actions';
import { SocialForm, SocialFormNotice, SocialSubmit, socialAction, socialField, useSocialFormPending } from './SocialUI';

const copy = {
  en: {
    title: 'Review feedback', empty: 'No feedback yet.', reviewer: 'Reviewer', you: 'You',
    edited: 'Edited', legacy: 'Earlier feedback · author not recorded', edit: 'Edit', delete: 'Delete',
    save: 'Save edit', cancel: 'Cancel', label: 'Edit feedback',
    saving: 'Saving…', deleting: 'Deleting…',
    confirm: 'Delete this feedback? This won’t change the review status.',
    invalid: 'Enter feedback before saving.', failed: 'Couldn’t save the change. Reload the post and try again.',
  },
  pt: {
    title: 'Feedback da revisão', empty: 'Ainda não há feedback.', reviewer: 'Revisor', you: 'Tu',
    edited: 'Editado', legacy: 'Feedback anterior · autor não registado', edit: 'Editar', delete: 'Eliminar',
    save: 'Guardar edição', cancel: 'Cancelar', label: 'Editar feedback',
    saving: 'A guardar…', deleting: 'A eliminar…',
    confirm: 'Eliminar este feedback? O estado da revisão não será alterado.',
    invalid: 'Escreve o feedback antes de guardar.', failed: 'Não foi possível guardar a alteração. Recarrega o post e tenta novamente.',
  },
} as const;

const secondary = `${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`;

export function ReviewFeedback({ post, editorId }: { post: SocialPost; editorId?: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const feedback = post.reviewFeedback ?? [];
  const time = new Intl.DateTimeFormat(language === 'pt' ? 'pt-PT' : 'en-IE', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
  });
  if (!editorId && !feedback.length && !post.reviewNote) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-white/5">
      <header className="flex items-center gap-2 px-3 py-3">
        <MessageSquare size={16} className="text-ozora-turquoise" aria-hidden="true" />
        <h3 className="text-sm font-bold text-ozora-cream">{text.title}</h3>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums text-ozora-cream/75">{feedback.length + Number(Boolean(post.reviewNote))}</span>
      </header>
      {feedback.length || post.reviewNote ? <ul className="divide-y divide-white/10 border-t border-white/10">
        {[...feedback].reverse().map((entry) => (
          <FeedbackEntry key={`${entry.id}-${entry.editedAt ?? ''}`} entry={entry} post={post} own={entry.authorId === editorId} text={text} time={time} />
        ))}
        {post.reviewNote ? <li className="space-y-1 px-3 py-3">
          <p className="text-xs font-semibold text-ozora-cream/70">{text.legacy}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-ozora-cream">{post.reviewNote}</p>
        </li> : null}
      </ul> : <p className="border-t border-white/10 px-3 py-3 text-sm text-ozora-cream/70">{text.empty}</p>}
    </section>
  );
}

function FeedbackEntry({ entry, post, own, text, time }: {
  entry: SocialReviewFeedback; post: SocialPost; own: boolean; text: typeof copy.en | typeof copy.pt; time: Intl.DateTimeFormat;
}) {
  const [mode, setMode] = useState<'read' | 'edit' | 'delete'>('read');
  const name = entry.authorName || text.reviewer;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase();
  return (
    <li className="flex min-w-0 items-start gap-3 px-3 py-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ozora-turquoise/15 text-xs font-bold text-ozora-turquoise" aria-hidden="true">{initials}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="break-all text-sm font-bold text-ozora-cream">{name}</span>
          {own ? <span className="text-xs font-semibold text-ozora-turquoise">{text.you}</span> : null}
          <time className="text-xs text-ozora-cream/70" dateTime={entry.createdAt}>{time.format(new Date(entry.createdAt))} UTC</time>
          {entry.editedAt ? <time className="text-xs text-ozora-cream/70" dateTime={entry.editedAt} title={`${time.format(new Date(entry.editedAt))} UTC`}>{text.edited}</time> : null}
        </div>
        {mode !== 'edit' ? <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ozora-cream">{entry.text}</p> : null}
        {own && mode === 'read' ? <div className="flex flex-wrap gap-2">
          <button type="button" className={secondary} onClick={() => setMode('edit')}><Pencil size={14} aria-hidden="true" />{text.edit}</button>
          <button type="button" className={secondary} onClick={() => setMode('delete')}><Trash2 size={14} aria-hidden="true" />{text.delete}</button>
        </div> : null}
        {own && mode !== 'read' ? <FeedbackEditor entry={entry} post={post} mode={mode} text={text} onCancel={() => setMode('read')} /> : null}
      </div>
    </li>
  );
}

function FeedbackEditor({ entry, post, mode, text, onCancel }: {
  entry: SocialReviewFeedback; post: SocialPost; mode: 'edit' | 'delete'; text: typeof copy.en | typeof copy.pt; onCancel: () => void;
}) {
  const [note, setNote] = useState(entry.text);
  const editing = mode === 'edit';
  return (
    <SocialForm action={changeReviewFeedbackAction} revision={post.version} className="space-y-2">
      <input type="hidden" name="id" value={post.id} />
      <input type="hidden" name="version" value={post.version} />
      <input type="hidden" name="feedbackId" value={entry.id} />
      <input type="hidden" name="intent" value={mode} />
      {editing ? <textarea name="note" aria-label={text.label} rows={3} maxLength={socialReviewFeedbackLimit} required value={note} onChange={(event) => setNote(event.target.value)} className={`${socialField} resize-y`} />
        : <p className="text-sm text-ozora-cream/80">{text.confirm}</p>}
      <SocialFormNotice invalid={text.invalid} failed={text.failed} />
      <div className="flex flex-wrap gap-2">
        <SocialSubmit tone={editing ? 'primary' : 'coral'} pendingLabel={editing ? text.saving : text.deleting} disabled={editing && (!note.trim() || note.trim() === entry.text)}>{editing ? text.save : text.delete}</SocialSubmit>
        <CancelFeedback label={text.cancel} onCancel={onCancel} />
      </div>
    </SocialForm>
  );
}

function CancelFeedback({ label, onCancel }: { label: string; onCancel: () => void }) {
  const pending = useSocialFormPending();
  return <button type="button" className={secondary} disabled={pending} onClick={onCancel}>{label}</button>;
}

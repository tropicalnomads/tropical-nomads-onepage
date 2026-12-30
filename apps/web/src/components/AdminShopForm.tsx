'use client';

import { AlertTriangle, Bold, CheckCircle2, Eye, EyeOff, Italic, PackageOpen, Plus, Store, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { sizeLabel } from '../../../one-pager/src/lib/shop.ts';
import { deleteShopProductAction, saveShopProductAction, type ShopDeleteNotice, type ShopProductNotice } from '../admin/shop-actions';
import { shopSizeCodes, type ShopProductValues } from '../admin/shop-values';
import { shopText } from '../i18n/shop-copy';
import { useLanguage } from '../i18n/provider';
import { shopCropSize } from '../shop/crop-image';
import { ShopMarkdown } from '../shop/markdown';
import { CroppedImageField } from './admin/CroppedImageField';
import { adminFieldClass as fieldClass } from './admin/form';
import { PendingLabel, unconfirmedRequest } from './admin/RequestPending';
import { Button } from './ui/Button';

interface ProductReview {
  name: string;
  description: string;
  amount: string;
  stock: { label: string; count: string }[];
  hidden: boolean;
}

const panelClass = 'min-w-0 rounded-2xl border border-white/10 bg-ozora-navy/55 p-3.5 shadow-[0_24px_70px_rgba(0,0,0,0.18)] md:rounded-[2rem] md:p-7';
const actionClass = 'h-auto min-h-12 min-w-0 px-2.5 py-2 text-center leading-tight [overflow-wrap:anywhere] [&>svg]:shrink-0 sm:px-5';
const formatClass = 'flex size-11 shrink-0 items-center justify-center rounded-xl text-ozora-cream/75 transition hover:bg-white/10 hover:text-ozora-cream focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ozora-turquoise';

function ProductDialog({ dialogRef, titleId, descriptionId, onCancel, actions, error, children, variant = 'review' }: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  titleId: string;
  descriptionId: string;
  onCancel: (event: SyntheticEvent<HTMLDialogElement>) => void;
  actions: ReactNode;
  error?: string;
  children: ReactNode;
  variant?: 'review' | 'success' | 'delete';
}) {
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={onCancel}
      className={`m-auto max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-2xl border bg-ozora-navy p-0 text-ozora-cream shadow-[0_30px_120px_rgba(0,0,0,0.7)] backdrop:bg-black/80 open:flex sm:rounded-[2rem] ${variant === 'review' ? 'max-w-[46rem]' : 'max-w-lg'} ${variant === 'delete' ? 'border-ozora-coral/30' : 'border-white/15'}`}
    >
      <div className={`min-h-0 overflow-y-auto overscroll-contain p-4 [overflow-wrap:anywhere] sm:p-7 ${variant === 'success' ? 'text-center' : ''}`}>
        {children}
      </div>
      <footer className="shrink-0 border-t border-white/10 p-3 sm:px-7 sm:py-4">
        {error ? <p role="alert" className="mb-2 rounded-lg border border-ozora-coral/30 bg-ozora-coral/10 p-2 text-sm font-semibold text-ozora-coral [overflow-wrap:anywhere]">{error}</p> : null}
        <div className={`grid grid-cols-2 gap-2 sm:flex sm:gap-3 ${variant === 'success' ? 'sm:justify-center' : 'sm:justify-end'}`}>
          {actions}
        </div>
      </footer>
    </dialog>
  );
}

export function AdminShopProductMissing() {
  const { language } = useLanguage();
  return (
    <section className={`${panelClass} mx-auto max-w-xl`}>
      <h1 className="font-display text-2xl font-bold text-ozora-cream md:text-3xl">{shopText(language, 'adminProductMissing')}</h1>
      <p className="mt-2 text-sm leading-relaxed text-ozora-cream/70">{shopText(language, 'adminProductMissingHelp')}</p>
      <Button href="/admin/shops" tone="back" className={`${actionClass} mt-4 max-w-full`}>{shopText(language, 'backShop')}</Button>
    </section>
  );
}

export function AdminShopForm({ values }: { values: ShopProductValues }) {
  const { language } = useLanguage();
  const [result, setResult] = useState<ShopProductNotice | null>(null);
  const [pending, setPending] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [description, setDescription] = useState(values.description);
  const [preview, setPreview] = useState<string | undefined>(values.image);
  const [imageFile, setImageFile] = useState<File>();
  const [imageRemoved, setImageRemoved] = useState(false);
  const [hidden, setHidden] = useState(values.hidden);
  const [review, setReview] = useState<ProductReview>();
  const [successOpen, setSuccessOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteResult, setDeleteResult] = useState<ShopDeleteNotice | null>(null);
  const [deleting, setDeleting] = useState(false);
  const inFlight = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const reviewDialogRef = useRef<HTMLDialogElement>(null);
  const successDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const creating = values.id === '';

  useEffect(() => {
    const dialog = reviewDialogRef.current;
    if (review && dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>('#shop-review-title')?.focus();
    } else if (!review && dialog?.open) {
      dialog.close();
      if (!successOpen) formRef.current?.querySelector<HTMLButtonElement>('#shop-review-trigger')?.focus();
    }
  }, [review, successOpen]);

  useEffect(() => {
    const dialog = successDialogRef.current;
    if (successOpen && dialog && !dialog.open) {
      dialog.showModal();
    }
  }, [successOpen]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (deleteOpen && dialog && !dialog.open) {
      dialog.showModal();
    } else if (!deleteOpen && dialog?.open) {
      dialog.close();
      formRef.current?.querySelector<HTMLButtonElement>('#shop-delete-trigger')?.focus();
    }
  }, [deleteOpen]);

  function formatDescription(marker: '*' | '**'): void {
    const textarea = descriptionRef.current;
    if (!textarea) {
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = description.slice(start, end);
    const next = `${description.slice(0, start)}${marker}${selected}${marker}${description.slice(end)}`.slice(0, 1000);
    flushSync(() => setDescription(next));
    textarea.focus();
    textarea.setSelectionRange(start + marker.length, start + marker.length + selected.length);
  }

  function productFormData(): FormData | undefined {
    if (!formRef.current) {
      return undefined;
    }
    const formData = new FormData(formRef.current);
    formData.set('hidden', hidden ? 'true' : 'false');
    formData.set('imageAction', imageRemoved ? 'remove' : 'keep');
    if (imageFile) {
      formData.set('image', imageFile);
    }
    return formData;
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (inFlight.current) return;
    const formData = productFormData();
    if (!formData) {
      return;
    }
    setResult(null);
    setUnconfirmed(false);
    setReview({
      name: String(formData.get('name') ?? ''),
      description: String(formData.get('description') ?? ''),
      amount: String(formData.get('amount') ?? ''),
      stock: shopSizeCodes.map((code) => ({ label: sizeLabel(code, language), count: String(formData.get(`stock-${code}`) ?? '0') })),
      hidden,
    });
  }

  async function commitSave(): Promise<void> {
    if (inFlight.current) return;
    const formData = productFormData();
    if (!formData) {
      return;
    }
    inFlight.current = true;
    setPending(true);
    setResult(null);
    setUnconfirmed(false);
    try {
      const saved = await saveShopProductAction(formData);
      setResult(saved);
      if (saved.notice === 'saved') {
        setReview(undefined);
        setSuccessOpen(true);
      }
    } catch {
      setUnconfirmed(true);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  async function deleteProduct(): Promise<void> {
    if (!values.id || inFlight.current) {
      return;
    }
    inFlight.current = true;
    setDeleting(true);
    setDeleteResult(null);
    setUnconfirmed(false);
    try {
      const deleted = await deleteShopProductAction(values.id);
      setDeleteResult(deleted);
      if (deleted.notice === 'deleted') {
        window.location.assign('/admin/shops');
        return;
      }
    } catch {
      setUnconfirmed(true);
    }
    setDeleting(false);
    inFlight.current = false;
  }

  return (
    <div className="mx-auto min-w-0 max-w-6xl">
      <Button href="/admin/shops" tone="back" size="sm" className="min-h-11 max-w-full">
        {shopText(language, 'backShop')}
      </Button>
      <div className="mt-4 md:mt-5">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ozora-yellow">{shopText(language, 'productDetails')}</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ozora-cream md:mt-2 md:text-4xl">
          {shopText(language, creating ? 'addProduct' : 'editProductTitle')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ozora-cream/60">{shopText(language, 'editorIntro')}</p>
      </div>

      <form ref={formRef} onSubmit={onSubmit} className="mt-5 grid grid-cols-1 gap-4 md:mt-8 md:gap-6 lg:grid-cols-[minmax(14rem,23rem)_minmax(0,1.65fr)] lg:items-start">
        {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
        <input type="hidden" name="hidden" value={hidden ? 'true' : 'false'} />

        <CroppedImageField
          shopEditor
          preview={preview}
          aspect={4 / 5}
          aspectClass="aspect-[4/5]"
          output={shopCropSize}
          fileName="product.webp"
          labels={{
            title: shopText(language, 'productImage'),
            ratio: shopText(language, 'imageRatio'),
            remove: shopText(language, 'removeImage'),
            noImage: shopText(language, 'noImage'),
            placeholder: shopText(language, 'imagePlaceholder'),
            replace: shopText(language, 'replaceImage'),
            upload: shopText(language, 'uploadImage'),
            help: shopText(language, 'imageHelp'),
            invalid: shopText(language, 'imageInvalid'),
            cropTitle: shopText(language, 'cropImage'),
            cropHelp: shopText(language, 'cropHelp'),
            cancel: shopText(language, 'cancel'),
            zoom: shopText(language, 'zoom'),
            cropping: shopText(language, 'croppingImage'),
            use: shopText(language, 'useImage'),
          }}
          onChange={(next) => {
            setPreview(next.preview);
            setImageFile(next.file);
            setImageRemoved(next.removed);
          }}
        />

        <div className="min-w-0 space-y-4 md:space-y-6">
          <section className={panelClass}>
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ozora-turquoise/10 text-ozora-turquoise">
                <PackageOpen size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-ozora-cream">{shopText(language, 'productDetails')}</h2>
                <p className="text-xs text-ozora-cream/60">{shopText(language, 'detailsHelp')}</p>
              </div>
            </div>

            <div className="mt-4 space-y-4 md:mt-6 md:space-y-5">
              <label className="block">
                <span className="text-sm font-bold text-ozora-cream">{shopText(language, 'titleLabel')}</span>
                <input name="name" required maxLength={80} defaultValue={values.name} className={`${fieldClass} mt-2`} />
              </label>

              <div>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <label htmlFor="shop-description" className="text-sm font-bold text-ozora-cream">
                    {shopText(language, 'descriptionLabel')}
                  </label>
                  <span id="shop-description-count" className="text-xs tabular-nums text-ozora-cream/60">{description.length}/1000</span>
                </div>
                <div className="mt-2 overflow-hidden rounded-2xl border border-white/15 bg-black/25 focus-within:border-ozora-turquoise focus-within:ring-2 focus-within:ring-ozora-turquoise/15">
                  <div className="flex items-center gap-1 border-b border-white/10 px-1.5 py-1">
                    <button
                      type="button"
                      onClick={() => formatDescription('**')}
                      aria-label={shopText(language, 'boldText')}
                      title={shopText(language, 'boldText')}
                      className={formatClass}
                    >
                      <Bold size={17} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => formatDescription('*')}
                      aria-label={shopText(language, 'italicText')}
                      title={shopText(language, 'italicText')}
                      className={formatClass}
                    >
                      <Italic size={17} aria-hidden="true" />
                    </button>
                    <span id="shop-description-help" className="ml-1 min-w-0 text-xs text-ozora-cream/60">{shopText(language, 'markdownHelp')}</span>
                  </div>
                  <textarea
                    ref={descriptionRef}
                    id="shop-description"
                    name="description"
                    required
                    maxLength={1000}
                    rows={6}
                    aria-describedby="shop-description-help shop-description-count"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    className="block w-full resize-y bg-transparent px-3 py-3 text-base leading-relaxed text-ozora-cream outline-none placeholder:text-ozora-cream/30 md:px-4"
                  />
                </div>
                {description.trim() ? (
                  <div className="mt-3 rounded-xl border border-white/10 bg-black/15 p-3 md:p-4">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ozora-cream/60">{shopText(language, 'preview')}</p>
                    <div className="text-sm leading-relaxed text-ozora-cream/75 [overflow-wrap:anywhere]">
                      <ShopMarkdown text={description} />
                    </div>
                  </div>
                ) : null}
              </div>

              <label className="block">
                <span className="text-sm font-bold text-ozora-cream">{shopText(language, 'priceLabel')}</span>
                <div className="relative mt-2">
                  <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-lg font-bold text-ozora-yellow">€</span>
                  <input
                    name="amount"
                    required
                    inputMode="decimal"
                    defaultValue={values.amount}
                    placeholder="50.00"
                    className={`${fieldClass} pl-10 font-bold tabular-nums`}
                  />
                </div>
              </label>
            </div>
          </section>

          <div className={panelClass}>
            <fieldset className="min-w-0" aria-describedby="shop-stock-help">
              <legend className="font-display text-xl font-bold text-ozora-cream">{shopText(language, 'stockLabel')}</legend>
              <p id="shop-stock-help" className="mt-1 text-xs text-ozora-cream/60">{shopText(language, 'stockHelp')}</p>
              <div className="mt-3 grid grid-cols-5 gap-1.5 md:mt-5 md:gap-3">
                {shopSizeCodes.map((code) => (
                  <label key={code} className="min-w-0 rounded-xl border border-white/15 bg-black/20 pt-2 text-center transition focus-within:border-ozora-turquoise focus-within:ring-2 focus-within:ring-ozora-turquoise/30 md:pb-2">
                    <span className="block text-xs font-bold uppercase tracking-wide text-ozora-cream/70">{sizeLabel(code, language)}</span>
                    <input
                      name={`stock-${code}`}
                      required
                      inputMode="numeric"
                      min={0}
                      max={999}
                      defaultValue={values.stock[code]}
                      aria-label={`${shopText(language, 'stockLabel')} ${sizeLabel(code, language)}`}
                      className="min-h-11 w-full min-w-0 bg-transparent text-center text-lg font-bold tabular-nums text-ozora-cream outline-none md:text-2xl"
                    />
                    <span className="hidden text-xs text-ozora-cream/55 md:block">{shopText(language, 'pieces')}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <section className={panelClass}>
            <div className="flex items-center justify-between gap-2.5 sm:gap-4">
              <div className="flex min-w-0 items-start gap-2.5 sm:items-center sm:gap-3">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-11 ${hidden ? 'bg-ozora-coral/10 text-ozora-coral' : 'bg-emerald-400/10 text-emerald-300'}`}>
                  {hidden ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
                </span>
                <div>
                  <h2 id="shop-visibility-label" className="font-display text-lg font-bold leading-tight text-ozora-cream sm:text-xl">{shopText(language, 'visibility')}</h2>
                  <p id="shop-visibility-help" className="mt-1 text-xs leading-relaxed text-ozora-cream/65">{shopText(language, hidden ? 'hiddenHelp' : 'visibleHelp')}</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!hidden}
                aria-labelledby="shop-visibility-label"
                aria-describedby="shop-visibility-help"
                onClick={() => setHidden((current) => !current)}
                className="grid h-11 w-14 shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
              >
                <span aria-hidden="true" className={`relative block h-8 w-full rounded-full border transition ${hidden ? 'border-white/30 bg-white/15' : 'border-transparent bg-emerald-400'}`}>
                  <span className={`absolute left-1 top-[3px] h-6 w-6 rounded-full bg-white shadow transition-transform ${hidden ? '' : 'translate-x-6'}`} />
                </span>
              </button>
            </div>
          </section>
        </div>
        <footer className={`tn-form-actions col-span-full grid items-center gap-2 sm:flex sm:flex-wrap ${creating ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <Button id="shop-review-trigger" type="submit" disabled={pending || deleting} className={`${actionClass} sm:min-w-40`}>
            {shopText(language, 'reviewProduct')}
          </Button>
          {creating ? null : (
            <Button
              id="shop-delete-trigger"
              type="button"
              tone="secondary"
              disabled={pending || deleting}
              className={actionClass}
              onClick={() => {
                setDeleteResult(null);
                setUnconfirmed(false);
                setDeleteOpen(true);
              }}
              icon={<Trash2 size={17} aria-hidden="true" />}
            >
              {shopText(language, 'deleteProduct')}
            </Button>
          )}
          <p role="status" className="col-span-full text-sm font-semibold text-emerald-300 empty:hidden">
            {result?.notice === 'saved' && !successOpen ? shopText(language, 'productSaved') : null}
          </p>
        </footer>
      </form>

      <ProductDialog
        dialogRef={reviewDialogRef}
        titleId="shop-review-title"
        descriptionId="shop-review-help"
        onCancel={(event) => {
          event.preventDefault();
          if (!inFlight.current) setReview(undefined);
        }}
        error={review && (unconfirmed || result?.notice === 'invalid' || result?.notice === 'denied') ? (
          unconfirmed ? unconfirmedRequest(language) : shopText(language, 'productInvalid')
        ) : undefined}
        actions={(
          <>
            <Button className={actionClass} tone="ghost" disabled={pending} onClick={() => setReview(undefined)}>
              {shopText(language, 'editChanges')}
            </Button>
            <Button className={actionClass} onClick={commitSave} disabled={pending}>
              <PendingLabel pending={pending} label={shopText(language, 'savingProduct')}>{shopText(language, 'saveChanges')}</PendingLabel>
            </Button>
          </>
        )}
      >
        {review ? (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ozora-yellow">{shopText(language, 'reviewChanges')}</p>
            <h2 id="shop-review-title" tabIndex={-1} className="mt-1 font-display text-2xl font-bold leading-tight outline-none sm:text-3xl">{shopText(language, 'checkProduct')}</h2>
            <p id="shop-review-help" className="mt-1 text-sm text-ozora-cream/65">{shopText(language, 'reviewHelp')}</p>

            <div className="mt-4 grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-3 sm:mt-6 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-5">
              <div className="flex aspect-[4/5] overflow-hidden rounded-xl border border-white/10 bg-black/25 sm:row-span-2 sm:rounded-2xl">
                {preview ? (
                  <img src={preview} alt={shopText(language, 'productImage')} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid w-full place-content-center p-2 text-center text-xs text-ozora-cream/65">{shopText(language, 'noImage')}</div>
                )}
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold leading-tight sm:text-2xl">{review.name}</h3>
                <p className="mt-1 text-lg font-bold tabular-nums text-ozora-yellow sm:text-2xl">€{review.amount}</p>
                <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${review.hidden ? 'bg-ozora-coral/10 text-ozora-coral' : 'bg-emerald-400/10 text-emerald-300'}`}>
                  {shopText(language, review.hidden ? 'hiddenProduct' : 'visibleProduct')}
                </span>
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <div className="text-sm leading-relaxed text-ozora-cream/75">
                  <ShopMarkdown text={review.description} />
                </div>
                <div className="mt-4 text-xs font-bold text-ozora-cream/70">{shopText(language, 'stockLabel')}</div>
                <dl className="mt-2 flex flex-wrap gap-1.5">
                  {review.stock.map((item) => (
                    <div key={item.label} className="flex flex-wrap gap-1 rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs">
                      <dt className="font-bold">{item.label}:</dt><dd className="tabular-nums">{item.count}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </>
        ) : null}
      </ProductDialog>

      <ProductDialog
        dialogRef={successDialogRef}
        titleId="shop-success-title"
        descriptionId="shop-success-help"
        variant="success"
        onCancel={(event) => event.preventDefault()}
        actions={(
          <>
            {creating ? (
              <Button href="/admin/shop/new" tone="ghost" className={actionClass} icon={<Plus size={17} aria-hidden="true" />}>
                {shopText(language, 'addAnotherProduct')}
              </Button>
            ) : (
              <Button
                tone="ghost"
                className={actionClass}
                onClick={() => {
                  successDialogRef.current?.close();
                  setSuccessOpen(false);
                  formRef.current?.querySelector<HTMLButtonElement>('#shop-review-trigger')?.focus();
                }}
              >
                {shopText(language, 'continueEditing')}
              </Button>
            )}
            <Button href="/admin/shops" className={actionClass} icon={<Store size={17} aria-hidden="true" />}>
              {shopText(language, 'goToShop')}
            </Button>
          </>
        )}
      >
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-400/10 text-emerald-300 sm:size-16">
          <CheckCircle2 size={28} aria-hidden="true" />
        </span>
        <h2 id="shop-success-title" className="mt-3 font-display text-2xl font-bold sm:text-3xl">
          {shopText(language, creating ? 'productCreated' : 'productUpdated')}
        </h2>
        <p id="shop-success-help" className="mt-2 text-sm leading-relaxed text-ozora-cream/65">
          {shopText(language, creating ? 'createdNext' : 'updatedNext')}
        </p>
      </ProductDialog>

      <ProductDialog
        dialogRef={deleteDialogRef}
        titleId="shop-delete-title"
        descriptionId="shop-delete-help"
        variant="delete"
        onCancel={(event) => {
          event.preventDefault();
          if (!inFlight.current) setDeleteOpen(false);
        }}
        error={deleteOpen && (unconfirmed || deleteResult?.notice === 'invalid' || deleteResult?.notice === 'denied') ? (
          unconfirmed ? unconfirmedRequest(language) : shopText(language, 'deleteFailed')
        ) : undefined}
        actions={(
          <>
            <Button tone="ghost" className={actionClass} autoFocus disabled={deleting} onClick={() => setDeleteOpen(false)}>
              {shopText(language, 'cancel')}
            </Button>
            <Button tone="secondary" className={actionClass} disabled={deleting} onClick={deleteProduct}>
              <PendingLabel pending={deleting} label={shopText(language, 'deletingProduct')}>{shopText(language, 'confirmDelete')}</PendingLabel>
            </Button>
          </>
        )}
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-ozora-coral/10 text-ozora-coral sm:size-14">
          <AlertTriangle size={25} aria-hidden="true" />
        </span>
        <h2 id="shop-delete-title" className="mt-3 font-display text-2xl font-bold sm:text-3xl">{shopText(language, 'deleteProduct')}</h2>
        <p id="shop-delete-help" className="mt-2 text-sm leading-relaxed text-ozora-cream/65">
          {shopText(language, 'deleteWarning').replace('{name}', () => values.name)}
        </p>
      </ProductDialog>
    </div>
  );
}

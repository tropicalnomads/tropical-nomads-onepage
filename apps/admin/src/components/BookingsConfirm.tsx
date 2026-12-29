'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function BookingsConfirm({ titleId, descriptionId, onClose, dismissOnBackdrop = false, children }: {
  titleId: string;
  descriptionId: string;
  onClose: () => void;
  dismissOnBackdrop?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={dismissOnBackdrop ? (event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      } : undefined}
      className="bookings-confirm rounded-3xl border border-white/15 bg-ozora-navy p-6 text-ozora-cream shadow-2xl max-sm:rounded-2xl max-sm:p-4"
    >
      {children}
    </dialog>
  );
}

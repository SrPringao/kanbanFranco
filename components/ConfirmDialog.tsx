"use client";

import { useEffect, useRef } from "react";

export function ConfirmDialog({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="anim-fade fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-message"
        className="card w-full max-w-sm rounded-3xl p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <p id="confirm-message" className="text-base font-semibold">
          {message}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-full border border-line px-4 text-sm font-medium text-ink-2 hover:text-ink"
          >
            Cancelar
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

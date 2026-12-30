import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';

interface PendingConfirm {
  message: string;
  title?: string;
  confirmLabel?: string;
  resolve: (ok: boolean) => void;
}

let listener: ((req: PendingConfirm | null) => void) | null = null;

/**
 * Shows a sleek themed in-app confirmation modal instead of native browser window.confirm().
 */
export function askConfirm(
  message: string,
  opts?: { title?: string; confirmLabel?: string }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (!listener) {
      resolve(window.confirm(message));
      return;
    }
    listener({
      message,
      title: opts?.title ?? 'Confirm delete',
      confirmLabel: opts?.confirmLabel ?? 'Delete',
      resolve,
    });
  });
}

export const ConfirmHost: React.FC = () => {
  const [req, setReq] = useState<PendingConfirm | null>(null);

  useEffect(() => {
    listener = setReq;
    return () => {
      listener = null;
    };
  }, []);

  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        req.resolve(false);
        setReq(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [req]);

  if (!req) return null;

  const close = (ok: boolean) => {
    req.resolve(ok);
    setReq(null);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
      onClick={() => close(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={req.title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl p-5 space-y-4 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--status-danger-bg)',
                color: 'var(--status-danger-text)',
                border: '1px solid var(--status-danger-border)',
              }}
            >
              <AlertTriangle className="w-4 h-4" />
            </span>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {req.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => close(false)}
            className="p-1 rounded-md hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {req.message}
        </p>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={() => close(false)} className="btn-secondary text-xs py-1.5 px-3.5">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => close(true)}
            className="rounded-lg text-xs font-semibold py-1.5 px-3.5 transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--status-err)',
              color: '#ffffff',
            }}
          >
            {req.confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

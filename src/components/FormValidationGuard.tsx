import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';

/**
 * Replaces ugly native browser HTML5 validation tooltips ("! Please fill in this field.")
 * with themed DayLedger error highlights and a crisp toast across the entire app.
 */
export const FormValidationGuard: React.FC = () => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | null = null;

    const showMsg = (msg: string) => {
      setErrorMsg(msg);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setErrorMsg(null), 4000);
    };

    const onInvalid = (e: Event) => {
      const target = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
      if (!target) return;
      e.preventDefault();
      target.setAttribute('data-invalid', 'true');
      target.focus();

      const label =
        target.getAttribute('placeholder') ||
        target.getAttribute('aria-label') ||
        target.getAttribute('title') ||
        'this field';

      if (target.validity.valueMissing) {
        showMsg(`Please fill in ${label.replace(/\.+$/, '')}.`);
      } else if (target.validity.typeMismatch) {
        showMsg(`Please enter a valid ${target.getAttribute('type') || 'value'}.`);
      } else {
        showMsg(target.validationMessage || `Please check ${label}.`);
      }
    };

    const onInput = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.hasAttribute('data-invalid')) {
        target.removeAttribute('data-invalid');
      }
    };

    window.addEventListener('invalid', onInvalid, true);
    window.addEventListener('input', onInput, true);
    window.addEventListener('change', onInput, true);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('invalid', onInvalid, true);
      window.removeEventListener('input', onInput, true);
      window.removeEventListener('change', onInput, true);
    };
  }, []);

  if (!errorMsg) return null;

  return (
    <div className="fixed undo-toast-pos z-50 w-[calc(100%-1.5rem)] max-w-sm">
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-xs font-medium shadow-xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          color: 'var(--status-danger-text)',
          border: '1px solid var(--status-danger-border)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="truncate">{errorMsg}</span>
        </div>
        <button
          type="button"
          onClick={() => setErrorMsg(null)}
          className="p-0.5 rounded opacity-70 hover:opacity-100 shrink-0"
          aria-label="Dismiss"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

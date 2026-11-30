import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
  requestId?: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  durationMs?: number;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss, durationMs = 4500 }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!toast) return;
    setExiting(false);

    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, Math.max(0, durationMs - 260));

    const removeTimer = window.setTimeout(() => {
      onDismiss();
    }, durationMs);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(removeTimer);
    };
  }, [toast, durationMs, onDismiss]);

  if (!toast) return null;

  const handleClose = () => {
    setExiting(true);
    window.setTimeout(() => {
      onDismiss();
    }, 240);
  };

  const isSuccess = toast.type === 'success';

  return createPortal(
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className={[
        'fixed bottom-5 right-5 z-50 w-full max-w-sm overflow-hidden rounded-[14px] border bg-white shadow-[0_14px_36px_rgba(22,32,44,0.22)]',
        isSuccess ? 'border-[#00C31D]/35' : 'border-[#FF170F]/35',
        exiting ? 'cazka-toast-exit' : 'cazka-toast-enter',
      ].join(' ')}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        {isSuccess ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#00C31D]" />
        ) : (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF170F]" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold leading-snug text-[#16202C]">
            {toast.text}
          </p>
          {toast.requestId && (
            <p className="mt-0.5 truncate font-mono text-[10px] text-[#747474] select-all">
              Ref: {toast.requestId}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="rounded-md p-1 text-[#747474] transition-colors duration-200 hover:bg-[#16202C]/8 hover:text-[#16202C] cursor-pointer"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div
        className={[
          'cazka-toast-progress h-1 w-full',
          isSuccess ? 'bg-[#00C31D]' : 'bg-[#FF170F]',
        ].join(' ')}
      />
    </div>,
    document.body
  );
};

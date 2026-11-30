import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  children?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  children,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return createPortal(
    <div
      className="cazka-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-[#16202C]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) {
          onCancel();
        }
      }}
    >
      <div className="cazka-modal-enter w-full max-w-md overflow-hidden rounded-[16px] bg-white shadow-[0_20px_50px_rgba(22,32,44,0.28)] border border-[#16202C]/10">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-[#16202C]/8">
          <div className="flex items-center gap-3">
            {danger && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF170F]/10">
                <AlertTriangle className="h-5 w-5 text-[#FF170F]" />
              </div>
            )}
            <h2
              id="confirm-modal-title"
              className="text-[16px] font-bold tracking-[0.2px] text-[#16202C]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg p-1.5 text-[#747474] transition-colors duration-200 hover:bg-[#16202C]/8 hover:text-[#16202C] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          <p className="text-[14px] font-medium leading-relaxed text-[#334155]">{description}</p>
          {children && <div className="mt-4">{children}</div>}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2.5 bg-[#F4F5F7] px-6 py-4 border-t border-[#16202C]/12">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-[10px] border border-[#16202C]/25 bg-white px-4 py-2 text-xs font-semibold text-[#16202C] transition-colors duration-200 hover:bg-[#EEEEEE] disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={[
              'rounded-[10px] px-4 py-2 text-xs font-semibold text-white transition-all duration-200 disabled:opacity-50 cursor-pointer',
              danger
                ? 'bg-[#FF170F] hover:bg-[#dc140d]'
                : 'bg-[#FF6B00] hover:bg-[#e86100]',
            ].join(' ')}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

import React from 'react';
import { AlertCircle, ArrowLeft, Clock, RefreshCw, SearchX } from 'lucide-react';
import { formatWibDateTime, isTimestampStale } from '@/utils/format';

export const ErrorBanner: React.FC<{
  message: string;
  requestId?: string;
  onRetry?: () => void;
}> = ({ message, requestId, onRetry }) => (
  <div
    className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#FF170F]/35 bg-[#FF170F]/[0.07] px-4 py-3 text-sm text-[#16202C]"
    role="alert"
  >
    <div className="flex items-start gap-2.5">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF170F]" />
      <div>
        <p className="text-xs font-semibold text-[#16202C]">{message}</p>
        {requestId && (
          <p className="mt-0.5 font-mono text-[11px] text-[#747474] select-all">
            Reference ID: {requestId}
          </p>
        )}
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#16202C]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#16202C] hover:bg-[#EEEEEE] cursor-pointer"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry
      </button>
    )}
  </div>
);

export const InlineErrorAlert: React.FC<{
  message: string;
  requestId?: string;
}> = ({ message, requestId }) => (
  <div
    className="rounded-[8px] border border-[#FF170F]/40 bg-[#FF170F]/10 px-3 py-2 text-xs font-semibold text-[#FF170F]"
    role="alert"
  >
    <p>{message}</p>
    {requestId && (
      <p className="mt-0.5 font-mono text-[10px] font-medium text-[#747474] select-all">
        Reference ID: {requestId}
      </p>
    )}
  </div>
);

export const StaleTimestampBadge: React.FC<{
  updatedAt?: string | null;
  label?: string;
}> = ({ updatedAt, label = 'Updated' }) => {
  if (!updatedAt) return null;
  const stale = isTimestampStale(updatedAt);
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
        stale
          ? 'bg-[#FF6B00]/15 text-[#FF6B00]'
          : 'bg-[#16202C]/8 text-[#747474]',
      ].join(' ')}
    >
      <Clock className="h-3 w-3" />
      {label}: {formatWibDateTime(updatedAt)} WIB{stale ? ' (Stale)' : ''}
    </span>
  );
};

export const LoadingBlock: React.FC<{ label?: string }> = ({ label = 'Loading data...' }) => (
  <div className="cazka-card flex items-center justify-center gap-3 py-14 text-sm font-semibold text-[#747474]">
    <RefreshCw className="h-4 w-4 animate-spin text-[#FF6B00]" />
    <span>{label}</span>
  </div>
);

export const EmptyBlock: React.FC<{ title: string; subtitle?: string }> = ({
  title,
  subtitle,
}) => (
  <div className="cazka-card py-12 px-6 text-center">
    <p className="text-sm font-bold text-[#16202C]">{title}</p>
    {subtitle && <p className="mt-1 text-xs font-medium text-[#747474]">{subtitle}</p>}
  </div>
);

export const ResourceNotFound: React.FC<{
  title: string;
  description: string;
  backLabel: string;
  onBack: () => void;
}> = ({ title, description, backLabel, onBack }) => (
  <div className="cazka-page-enter flex min-h-[52vh] items-center justify-center py-6">
    <div className="w-full max-w-md overflow-hidden rounded-[16px] border border-[#16202C]/10 bg-white shadow-[0_12px_36px_rgba(22,32,44,0.1)]">
      <div className="px-7 pt-7 pb-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FF6B00]/12">
          <SearchX className="h-6 w-6 text-[#FF6B00]" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-[#FF6B00]">404</p>
        <h2 className="mt-1 text-[18px] font-bold text-[#16202C]">{title}</h2>
        <p className="mt-2 text-[14px] font-medium leading-relaxed text-[#334155]">
          {description}
        </p>
      </div>
      <div className="flex justify-center border-t border-[#16202C]/10 bg-[#F4F5F7] px-7 py-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-2 rounded-[10px] bg-[#FF6B00] px-5 text-xs font-semibold text-white transition-colors duration-200 hover:bg-[#e86100] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </button>
      </div>
    </div>
  </div>
);

import React from 'react';
import { RefreshCw, Search, X } from 'lucide-react';

interface PageToolbarProps {
  title: string;
  leftExtra?: React.ReactNode;
  children?: React.ReactNode;
}

export const PageToolbar: React.FC<PageToolbarProps> = ({ title, leftExtra, children }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="text-[20px] font-semibold tracking-[0.8px] text-[#16202C]">{title}</h2>
      {leftExtra}
    </div>
    {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
  </div>
);

interface ToolbarSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

export const ToolbarSearchInput: React.FC<ToolbarSearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
}) => (
  <div className="relative w-full sm:w-[240px]">
    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#747474]" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="h-9 w-full rounded-[10px] border border-[#747474] bg-[#EEEEEE] pl-9 pr-8 text-xs font-medium text-[#16202C] placeholder:text-[#747474] transition-colors focus:border-[#FF6B00] focus:bg-white focus:outline-none"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#747474] hover:bg-[#16202C]/10 hover:text-[#16202C] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </div>
);

interface ToolbarRefreshButtonProps {
  onClick: () => void;
  loading?: boolean;
  ariaLabel?: string;
}

export const ToolbarRefreshButton: React.FC<ToolbarRefreshButtonProps> = ({
  onClick,
  loading = false,
  ariaLabel = 'Refresh',
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading}
    aria-label={ariaLabel}
    className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#747474] bg-[#EEEEEE] px-3.5 text-xs font-semibold text-[#16202C] transition-colors hover:bg-white disabled:opacity-50 cursor-pointer"
  >
    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[#FF6B00]' : ''}`} />
    <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
  </button>
);

interface ToolbarPrimaryButtonProps {
  onClick: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

export const ToolbarPrimaryButton: React.FC<ToolbarPrimaryButtonProps> = ({
  onClick,
  disabled = false,
  icon,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#FF6B00] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#e86100] disabled:opacity-50 cursor-pointer"
  >
    {icon}
    <span>{children}</span>
  </button>
);

export const TOOLBAR_SELECT_CLASS =
  'cazka-select h-9 rounded-[10px] border border-[#747474] bg-[#EEEEEE] pl-3 pr-9 text-xs font-semibold text-[#16202C] transition-colors focus:border-[#FF6B00] focus:bg-white focus:outline-none';

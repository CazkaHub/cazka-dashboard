import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  totalPages,
  totalItems,
  limit,
  onPageChange,
  onLimitChange,
}) => {
  const safeTotalPages = Math.max(1, totalPages);
  const pages = Array.from({ length: Math.min(5, safeTotalPages) }, (_, idx) => {
    const start = Math.max(1, Math.min(page - 2, safeTotalPages - 4));
    return start + idx;
  }).filter((p) => p <= safeTotalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[13px] font-medium text-[#747474]">
      <div className="flex items-center gap-2">
        <span>Showing</span>
        {onLimitChange ? (
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="cazka-select-sm rounded-[6px] border border-[#747474] bg-[#EEEEEE] pl-2.5 pr-7 py-0.5 text-[13px] font-semibold text-[#16202C]"
            aria-label="Items per page"
          >
            {[10, 20, 50].map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <span className="rounded-[6px] border border-[#747474] px-2 py-0.5 font-semibold text-[#16202C]">
            {limit}
          </span>
        )}
        <span>data per page</span>
      </div>

      <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
        <span>
          Page {page} of {safeTotalPages} (Total {totalItems} results)
        </span>
        <div className="inline-flex overflow-hidden rounded-[6px] border border-[#747474]">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="flex h-7 w-7 items-center justify-center bg-[#EEEEEE] text-[#16202C] transition-all duration-200 hover:bg-[#16202C]/10 active:scale-95 disabled:opacity-40 cursor-pointer"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          {pages.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={[
                'h-7 min-w-[28px] border-l border-[#747474] px-2 text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer',
                p === page
                  ? 'bg-[#747474] text-[#EEEEEE]'
                  : 'bg-[#EEEEEE] text-[#16202C] hover:bg-[#16202C]/10',
              ].join(' ')}
            >
              {p}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= safeTotalPages}
            onClick={() => onPageChange(page + 1)}
            className="flex h-7 w-7 items-center justify-center border-l border-[#747474] bg-[#EEEEEE] text-[#16202C] transition-all duration-200 hover:bg-[#16202C]/10 active:scale-95 disabled:opacity-40 cursor-pointer"
            aria-label="Next page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

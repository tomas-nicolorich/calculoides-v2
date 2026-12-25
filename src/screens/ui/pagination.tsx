import type { ReactElement } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from './icon-button.tsx';

/** `1–25 of 60` and the two arrows. Nothing when everything fits on one page. */
export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  /** From 1. */
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}): ReactElement | null {
  if (total <= pageSize) {
    return null;
  }
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3">
      <span className="font-mono text-xs text-slate-500 tnum dark:text-slate-400">
        {first}–{last} of {total}
      </span>
      <div className="flex gap-2">
        <IconButton
          bordered
          size="sm"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => {
            onPage(page - 1);
          }}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </IconButton>
        <IconButton
          bordered
          size="sm"
          aria-label="Next page"
          disabled={last >= total}
          onClick={() => {
            onPage(page + 1);
          }}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </IconButton>
      </div>
    </nav>
  );
}

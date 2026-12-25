import type { ReactElement } from 'react';
import { Lock } from 'lucide-react';

/** Above an archived month, on every screen that shows one. */
export function ArchivedNotice(): ReactElement {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
      <Lock size={16} aria-hidden="true" className="flex-none" />
      This month is archived, so nothing in it can change.
    </p>
  );
}

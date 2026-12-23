import type { ReactElement } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '../ui/cn.ts';
import { toggleTheme } from './toggle-theme.ts';

/** The "Dark Mode" row with its switch, for the sidebar and the More sheet. */
export function ThemeToggle({ className }: { className?: string }): ReactElement {
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl p-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer rail:justify-center',
        className,
      )}
    >
      <Sun size={18} aria-hidden="true" className="text-amber-500 dark:hidden" />
      <Moon size={18} aria-hidden="true" className="hidden text-brand-balance dark:block" />
      <span className="flex-1 text-left rail:sr-only">Dark Mode</span>
      <span
        aria-hidden="true"
        className="h-5 w-10 rounded-full bg-slate-200 p-1 transition-colors dark:bg-brand-balance rail:hidden"
      >
        <span className="block h-3 w-3 rounded-full bg-white transition-transform dark:translate-x-5" />
      </span>
    </button>
  );
}

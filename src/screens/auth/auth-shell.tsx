import type { ReactElement, ReactNode } from 'react';
import { ThemeIconToggle } from '../theme/theme-icon-toggle.tsx';
import { Logo } from '../ui/logo.tsx';

/** The page around an auth card: the brand, and the theme toggle in the corner. */
export function AuthShell({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center gap-8 bg-slate-50 dark:bg-slate-950 px-4">
      <div className="absolute top-4 right-4">
        <ThemeIconToggle />
      </div>
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 shrink-0">
          <Logo className="w-full h-full" />
        </div>
        <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Calculoides
        </span>
      </div>
      {children}
    </div>
  );
}

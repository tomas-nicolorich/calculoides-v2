import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { Logo } from '../ui/logo.tsx';
import { GroupSwitcher } from './group-switcher.tsx';

export function PhoneTopBar(): ReactElement {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/80 print:hidden">
      <Link to="/groups" className="flex shrink-0 items-center gap-2 outline-none">
        <Logo className="h-8 w-8" />
        <span className="text-lg font-bold text-slate-900 dark:text-white">Calculoides</span>
      </Link>
      <div className="min-w-0 flex-1">
        <GroupSwitcher />
      </div>
    </header>
  );
}

import type { ReactElement } from 'react';
import { Moon, Sun } from 'lucide-react';
import { IconButton } from '../ui/icon-button.tsx';
import { toggleTheme } from './toggle-theme.ts';

export function ThemeIconToggle(): ReactElement {
  return (
    <IconButton bordered hover="transfer" aria-label="Toggle theme" onClick={toggleTheme}>
      <Sun size={18} className="hidden dark:block" />
      <Moon size={18} className="dark:hidden" />
    </IconButton>
  );
}

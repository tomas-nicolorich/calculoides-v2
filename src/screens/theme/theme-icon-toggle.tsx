import type { ReactElement } from 'react';
import { Moon, Sun } from 'lucide-react';
import { IconButton } from '../ui/icon-button.tsx';

// The class on <html> is the only state. It is set before React starts (see
// theme-script.ts), so the icon comes from CSS and only a click changes it.
function toggleTheme(): void {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

export function ThemeIconToggle(): ReactElement {
  return (
    <IconButton bordered hover="transfer" aria-label="Toggle theme" onClick={toggleTheme}>
      <Sun size={18} className="hidden dark:block" />
      <Moon size={18} className="dark:hidden" />
    </IconButton>
  );
}

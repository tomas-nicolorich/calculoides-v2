// The class on <html> is the only state. It is set before React starts (see
// theme-script.ts), so the toggles draw themselves from CSS and only a click
// changes it.
import { THEME_KEY } from './theme-script.ts';

export function toggleTheme(): void {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
}

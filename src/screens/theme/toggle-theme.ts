// The class on <html> is the only state. It is set before React starts (see
// theme-script.ts), so the toggles draw themselves from CSS and only a click
// changes it.
export function toggleTheme(): void {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

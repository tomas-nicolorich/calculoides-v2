// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_SCRIPT } from './theme-script.ts';

/** What `<html>` gets before the first paint, for one device and stored choice. */
function isDarkWith(stored: string | null, deviceIsDark: boolean): boolean {
  vi.stubGlobal('localStorage', { getItem: (key: string) => (key === 'theme' ? stored : null) });
  vi.stubGlobal('matchMedia', () => ({ matches: deviceIsDark }));
  // Runs it as the browser runs the tag in <head>.
  const tag = document.createElement('script');
  tag.textContent = THEME_SCRIPT;
  // oxlint-disable-next-line unicorn/prefer-global-this -- jsdom only runs scripts in its own window
  window.eval(tag.textContent);
  return document.documentElement.classList.contains('dark');
}

describe('the theme script', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    vi.unstubAllGlobals();
  });

  it('follows the device while the User has not chosen', () => {
    expect(isDarkWith(null, false)).toBe(false);
    expect(isDarkWith(null, true)).toBe(true);
  });

  it("uses the choice stored under 'theme', whatever the device says", () => {
    expect(isDarkWith('light', true)).toBe(false);
    expect(isDarkWith('dark', false)).toBe(true);
  });
});

// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from './theme-toggle.tsx';

let stored = new Map<string, string>();

function isDark(): boolean {
  return document.documentElement.classList.contains('dark');
}

function toggle(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Dark Mode' }));
}

describe('ThemeToggle', () => {
  beforeEach(() => {
    // Node's own `localStorage` global hides jsdom's, and does nothing without a file.
    stored = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    document.documentElement.classList.remove('dark');
  });

  it('turns dark mode on and remembers it', () => {
    render(<ThemeToggle />);

    toggle();

    expect(isDark()).toBe(true);
    expect(stored.get('theme')).toBe('dark');
  });

  it('turns dark mode off and remembers that', () => {
    document.documentElement.classList.add('dark');
    render(<ThemeToggle />);

    toggle();

    expect(isDark()).toBe(false);
    expect(stored.get('theme')).toBe('light');
  });

  it('changes nothing until the User chooses', () => {
    document.documentElement.classList.add('dark');

    render(<ThemeToggle />);

    expect(isDark()).toBe(true);
    expect(stored.size).toBe(0);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startingDate } from './record-date.ts';

beforeEach(() => {
  // Still 15 April in UTC, already 16 April in Madrid.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T22:30:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the date a new record starts at', () => {
  it('is today in Madrid on the current month', () => {
    expect(startingDate('2026-04-01')).toBe('2026-04-16');
  });

  it('is the last day of a past month on screen', () => {
    expect(startingDate('2026-02-01')).toBe('2026-02-28');
    expect(startingDate('2025-12-01')).toBe('2025-12-31');
  });
});

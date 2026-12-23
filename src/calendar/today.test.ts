import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentMonth } from './today.ts';

function setNow(instant: string): void {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(instant) });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('the current month', () => {
  it.each([
    ['2026-03-15T12:00:00Z', '2026-03-01'],
    // Winter: Madrid is an hour ahead of UTC.
    ['2026-01-31T22:59:59Z', '2026-01-01'],
    ['2026-01-31T23:00:00Z', '2026-02-01'],
    ['2026-12-31T23:30:00Z', '2027-01-01'],
    // Summer: two hours ahead.
    ['2026-06-30T21:59:59Z', '2026-06-01'],
    ['2026-06-30T22:00:00Z', '2026-07-01'],
  ])('at %s follows Madrid: %s', (instant, month) => {
    setNow(instant);

    expect(currentMonth()).toBe(month);
  });
});

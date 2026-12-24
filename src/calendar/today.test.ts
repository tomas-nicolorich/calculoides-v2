import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentMonth, dayAndMonth, today } from './today.ts';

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

describe('the day of an instant', () => {
  it('is the day in Madrid', () => {
    expect(dayAndMonth(new Date('2026-12-13T23:30:00Z'))).toBe('14 December');
  });
});

describe('today', () => {
  it.each([
    // The clocks go forward on 29 March 2026: midnight moves from 23:00 to 22:00 UTC.
    ['2026-03-28T22:59:59Z', '2026-03-28'],
    ['2026-03-28T23:00:00Z', '2026-03-29'],
    ['2026-03-29T21:59:59Z', '2026-03-29'],
    ['2026-03-29T22:00:00Z', '2026-03-30'],
    // They go back on 25 October: midnight returns to 23:00 UTC.
    ['2026-10-24T21:59:59Z', '2026-10-24'],
    ['2026-10-24T22:00:00Z', '2026-10-25'],
    ['2026-10-25T22:59:59Z', '2026-10-25'],
    ['2026-10-25T23:00:00Z', '2026-10-26'],
  ])('at %s is the day in Madrid: %s', (instant, day) => {
    setNow(instant);

    expect(today()).toBe(day);
  });
});

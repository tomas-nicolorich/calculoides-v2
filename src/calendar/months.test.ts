import { describe, expect, it } from 'vitest';
import {
  isDay,
  isMonth,
  monthAndYear,
  monthInAddress,
  monthName,
  monthOf,
  monthOfAddress,
  monthsAfter,
  yearOf,
} from './months.ts';

describe('a month', () => {
  it('is written as its first day', () => {
    expect(isMonth('2026-03-01')).toBe(true);
  });

  it.each(['2026-03-02', '2026-13-01', '2026-00-01', '2026-03', ''])('is not "%s"', (text) => {
    expect(isMonth(text)).toBe(false);
  });

  it('goes into a page address without its day, and back', () => {
    expect(monthInAddress('2026-11-01')).toBe('2026-11');
    expect(monthOfAddress('2026-11')).toBe('2026-11-01');
  });

  it.each(['2026-13', '2026-1', '2026-11-01', 'november', ''])(
    'is not read from the address "%s"',
    (text) => {
      expect(monthOfAddress(text)).toBeNull();
    },
  );
});

describe('a month on screen', () => {
  it('has its English name and its year', () => {
    expect([monthName('2026-01-01'), yearOf('2026-01-01')]).toStrictEqual(['January', '2026']);
    expect([monthName('2027-12-01'), yearOf('2027-12-01')]).toStrictEqual(['December', '2027']);
    expect(monthAndYear('2026-03-01')).toBe('March 2026');
  });
});

describe('a day', () => {
  it('is written with four, two and two digits', () => {
    expect(isDay('2026-03-15')).toBe(true);
  });

  it.each(['2026-3-15', '2026-03-5', '26-03-15', '12026-03-15', '2026-03-15T00', ''])(
    'is not written as "%s"',
    (text) => {
      expect(isDay(text)).toBe(false);
    },
  );

  it('is in the month that starts on its first day', () => {
    expect(monthOf('2026-03-15')).toBe('2026-03-01');
    expect(monthOf('2026-03-01')).toBe('2026-03-01');
  });
});

describe('the months after another', () => {
  it('run up to and including the last one, across a new year', () => {
    expect(monthsAfter('2026-11-01', '2027-02-01')).toEqual([
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
    ]);
  });

  it('are none when the last one is not later', () => {
    expect(monthsAfter('2026-03-01', '2026-03-01')).toEqual([]);
    expect(monthsAfter('2026-03-01', '2026-01-01')).toEqual([]);
  });
});

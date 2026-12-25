import { describe, expect, it } from 'vitest';
import {
  dayNumber,
  daysIn,
  isDay,
  isMonth,
  isRealDay,
  lastDayOf,
  longDate,
  monthAndYear,
  monthInAddress,
  monthName,
  monthOf,
  monthOfAddress,
  monthsAfter,
  shortDate,
  weekdayOf,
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

describe('the days of a month', () => {
  it.each([
    ['2026-01-01', 31],
    ['2026-02-01', 28],
    ['2028-02-01', 29],
    ['2100-02-01', 28],
    ['2000-02-01', 29],
    ['2026-04-01', 30],
  ])('has %s with %i of them', (month, days) => {
    expect(daysIn(month)).toBe(days);
  });

  it('ends on its last day', () => {
    expect(lastDayOf('2026-02-01')).toBe('2026-02-28');
    expect(lastDayOf('2026-11-01')).toBe('2026-11-30');
  });

  it.each(['2026-03-15', '2028-02-29'])('takes %s as a day there is', (day) => {
    expect(isRealDay(day)).toBe(true);
  });

  it.each(['2026-02-29', '2026-04-31', '2026-13-01', '2026-04-00', '2026-4-1', ''])(
    'takes "%s" as no day at all',
    (day) => {
      expect(isRealDay(day)).toBe(false);
    },
  );

  it('numbers a day within its month', () => {
    expect(dayNumber('2026-03-05')).toBe(5);
  });

  // Checked against a printed calendar. 0 is Monday.
  it.each([
    ['2026-12-25', 4],
    ['2026-03-01', 6],
    ['2026-06-01', 0],
    ['2028-02-29', 1],
  ])('knows that %s is weekday %i', (day, weekday) => {
    expect(weekdayOf(day)).toBe(weekday);
  });

  it('is written short for a list, and in full for a calendar', () => {
    expect(shortDate('2026-12-05')).toBe('05 Dec 2026');
    expect(longDate('2026-12-25')).toBe('Friday, 25 December 2026');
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

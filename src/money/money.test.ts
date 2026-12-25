import { describe, expect, it } from 'vitest';
import {
  amountText,
  centsOf,
  formatMoney,
  formatMoneyCompact,
  formatPercentage,
  roundedDownShare,
  wholePercentage,
} from './money.ts';

describe('an amount put into a field', () => {
  it.each([
    [0, '0.00'],
    [7, '0.07'],
    [115, '1.15'],
    [250_050, '2500.50'],
    [2_147_483_647, '21474836.47'],
  ])('writes %i cents as %s, which reads back as the same', (cents, text) => {
    expect(amountText(cents)).toBe(text);
    expect(centsOf(text)).toBe(cents);
  });
});

describe('how much of an amount is spent', () => {
  it.each([
    [0, 10_000, 0],
    [1, 300, 0],
    [2, 300, 1],
    [7950, 10_000, 80],
    [10_000, 10_000, 100],
    [15_000, 10_000, 150],
    // Nothing to spend: any spending is all of it.
    [0, 0, 0],
    [1, 0, 100],
  ])('has %i of %i as %i%%', (part, whole, percentage) => {
    expect(wholePercentage(part, whole)).toBe(percentage);
  });
});

describe('a percentage', () => {
  it.each([
    [0, '0.0%'],
    [50, '50.0%'],
    [33.4, '33.4%'],
    [100, '100.0%'],
  ])('writes %d with one decimal, as %s', (value, text) => {
    expect(formatPercentage(value)).toBe(text);
  });
});

describe('a typed amount', () => {
  it.each([
    ['0', 0],
    ['2500', 250_000],
    ['1234.5', 123_450],
    // 1.15 × 100 is 114.999… as a number.
    ['1.15', 115],
    ['.07', 7],
    ['21474836.47', 2_147_483_647],
  ])('reads %s as cents', (typed, cents) => {
    expect(centsOf(typed)).toBe(cents);
  });

  it.each(['', ' ', '.', '-1', '1.005', '1e3', '12,50', '21474836.48'])(
    'is not one: "%s"',
    (typed) => {
      expect(centsOf(typed)).toBeNull();
    },
  );
});

describe('a proportional share', () => {
  it('is rounded down, and says what rounding lost', () => {
    expect(roundedDownShare(100, 1, 3)).toEqual({ share: 33, lost: 1 });
  });

  it('loses nothing when it comes out even', () => {
    expect(roundedDownShare(100, 1, 2)).toEqual({ share: 50, lost: 0 });
  });

  // A quota can be negative, and the Amounts Owed split by quotas.
  it('rounds down for a negative weight too', () => {
    expect(roundedDownShare(100, -1, 3)).toEqual({ share: -34, lost: 2 });
  });

  // The product, about 4.6 × 10^18, is past what a number holds exactly.
  it('stays exact at the largest amounts', () => {
    expect(roundedDownShare(2_147_483_647, 2_147_483_647, 4_294_967_293)).toEqual({
      share: 1_073_741_823,
      lost: 3_221_225_470,
    });
  });
});

describe('money, held in cents', () => {
  it.each([
    [0, '€0.00'],
    [5, '€0.05'],
    [123_456, '€1,234.56'],
    [210_050, '€2,100.50'],
  ])('writes %i cents as %s', (cents, text) => {
    expect(formatMoney(cents)).toBe(text);
  });

  it('shortens amounts from a million, for places with little room', () => {
    expect(formatMoneyCompact(99_999_999)).toBe('€999,999.99');
    expect(formatMoneyCompact(100_000_000)).toBe('€1M');
    expect(formatMoneyCompact(120_000_000)).toBe('€1.2M');
  });
});

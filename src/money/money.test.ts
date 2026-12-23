import { describe, expect, it } from 'vitest';
import { formatMoney, formatMoneyCompact } from './money.ts';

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
    expect(formatMoneyCompact(120_000_000)).toBe('€1.2M');
  });
});

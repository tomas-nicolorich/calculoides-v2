import { describe, expect, it } from 'vitest';
import { monthShown } from './month-shown.ts';

const current = '2026-04-01';
const months = ['2026-02-01', '2026-03-01', '2026-04-01'];

describe('the month on screen', () => {
  it('is the current one when the address names none', () => {
    expect(monthShown(undefined, { current, months })).toBe(current);
  });

  it('is the one the address names, if the Group has it', () => {
    expect(monthShown('2026-02', { current, months })).toBe('2026-02-01');
  });

  it.each(['2026-01', '2026-05', 'soon', '2026-13'])(
    'falls back to the current one for "%s"',
    (asked) => {
      expect(monthShown(asked, { current, months })).toBe(current);
    },
  );

  // While the Group's months are on their way, its sections can already load.
  it('is the one asked for until the months are known, unless it is yet to come', () => {
    expect(monthShown('2025-12', { current })).toBe('2025-12-01');
    expect(monthShown('2026-05', { current })).toBe(current);
    expect(monthShown(undefined, { current })).toBe(current);
  });
});

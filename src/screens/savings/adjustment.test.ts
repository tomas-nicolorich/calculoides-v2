// What a card shows while its Contributions are being adjusted, and what a save
// of them sends.
import { describe, expect, it } from 'vitest';
import { adjustedView, resetRows, typeIn, undoReset, untouched } from './adjustment.ts';

const april = '2026-04-01';

const olga = { id: 'olga', name: 'Olga', income: 300_000, isFormer: false, isSelf: true };
const mel = { id: 'mel', name: 'Mel', income: 100_000, isFormer: false, isSelf: false };
const flat = [olga, mel];

/** €1,000 more by September is €250 a month: €187.50 for Olga and €62.50 for Mel. */
const sofa = {
  id: 'sofa',
  name: 'Sofa',
  icon: 'sofa',
  targetCents: 125_000,
  currentCents: 25_000,
  targetMonth: '2026-09-01',
  customised: [] as { memberId: string; amountCents: number }[],
};

/** Mel saves €10 of their own. */
const customised = { ...sofa, customised: [{ memberId: 'mel', amountCents: 1000 }] };

/** Each row as `[name, field, amount, is customised]`. */
const rowsOf = (view: ReturnType<typeof adjustedView>) =>
  view.rows.map((row) => [row.member.name, row.text, row.amount, row.isCustomised]);

const viewOfSofa = (...[adjustment, goal = sofa]: [typeof untouched, typeof sofa?]) =>
  adjustedView(goal, flat, april, adjustment);

describe('an untouched Adjust', () => {
  it('shows what is saved, and has nothing to send', () => {
    const view = viewOfSofa(untouched, customised);

    expect(rowsOf(view)).toStrictEqual([
      ['Olga', '187.50', 18_750, false],
      ['Mel', '10.00', 1000, true],
    ]);
    expect(view.changed).toStrictEqual([]);
    expect(view.wrong).toBeNull();
  });
});

describe('a typed Contribution', () => {
  it('moves the total and the Projected Date before it is saved', () => {
    const view = viewOfSofa(typeIn(untouched, 'olga', '100'));

    expect(view.total).toBe(16_250);
    expect(view.forecast).toStrictEqual({
      status: 'late',
      projectedMonth: '2026-11-01',
      monthsLate: 2,
    });
  });

  it('is the only row sent', () => {
    const view = viewOfSofa(typeIn(untouched, 'olga', '100'));

    expect(view.changed).toStrictEqual([{ memberId: 'olga', amountCents: 10_000 }]);
    expect(rowsOf(view)).toStrictEqual([
      ['Olga', '100', 10_000, true],
      ['Mel', '62.50', 6250, false],
    ]);
  });

  it('is not sent when it is back at what Income Split gives', () => {
    const view = viewOfSofa(typeIn(untouched, 'olga', '187.50'));

    expect(view.changed).toStrictEqual([]);
    expect(view.rows[0]?.isCustomised).toBe(false);
  });

  it('keeps a customised row customised at what Income Split gives', () => {
    const view = viewOfSofa(typeIn(untouched, 'mel', '62.5'), customised);

    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: 6250 }]);
  });

  it.each(['', '-1', '1.005'])('that reads "%s" keeps the preview, and says so', (text) => {
    const view = viewOfSofa(typeIn(typeIn(untouched, 'olga', text), 'mel', text), customised);

    expect(view.wrong).toBe('Enter a valid non-negative amount for Olga, Mel.');
    expect(view.rows.map((row) => [row.isWrong, row.text, row.amount])).toStrictEqual([
      [true, text, 18_750],
      [true, text, 1000],
    ]);
  });
});

describe('Reset to Income Split', () => {
  it('puts the rows back on the calculated amounts, and sends the customised ones', () => {
    const view = viewOfSofa(resetRows(untouched, ['olga', 'mel']), customised);

    expect(rowsOf(view)).toStrictEqual([
      ['Olga', '187.50', 18_750, false],
      ['Mel', '62.50', 6250, false],
    ]);
    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: null }]);
  });

  it('leaves the rows that it isn’t given', () => {
    const typed = typeIn(untouched, 'olga', '100');

    const view = viewOfSofa(resetRows(typed, ['mel']), customised);

    expect(view.changed).toStrictEqual([
      { memberId: 'olga', amountCents: 10_000 },
      { memberId: 'mel', amountCents: null },
    ]);
  });

  it('can be undone, with what was typed before it', () => {
    const typed = typeIn(untouched, 'olga', '100');
    const reset = resetRows(typed, ['olga', 'mel']);

    expect(reset.beforeReset).not.toBeNull();
    expect(undoReset(reset)).toStrictEqual(typed);
  });

  it('can still be undone after being pressed twice', () => {
    const typed = typeIn(untouched, 'olga', '100');
    const twice = resetRows(resetRows(typed, ['olga', 'mel']), ['olga', 'mel']);

    expect(undoReset(twice)).toStrictEqual(typed);
  });

  it('can be typed over, and a row back at the calculated amount stays reset', () => {
    const reset = resetRows(untouched, ['mel']);

    const view = viewOfSofa(typeIn(reset, 'mel', '62.50'), customised);

    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: null }]);
  });
});

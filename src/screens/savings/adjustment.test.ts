// What a card shows while its Contributions are being adjusted, and what a save
// of them sends.
import { describe, expect, it } from 'vitest';
import { adjustedView, resetRows, typeIn, undoReset, untouched } from './adjustment.ts';

const april = '2026-04-01';

const olga = { id: 'olga', name: 'Olga', income: 300_000, isFormer: false, isSelf: true };
const mel = { id: 'mel', name: 'Mel', income: 100_000, isFormer: false, isSelf: false };
const flat = [olga, mel];
/** Mel earns as much as Olga, so Income Split gives each €125. */
const afterRaise = [olga, { ...mel, income: 300_000 }];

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

/** Mel saves their own amount, €10 unless a test says otherwise. */
const melSaves = (amountCents = 1000) => ({
  ...sofa,
  customised: [{ memberId: 'mel', amountCents }],
});
const customised = melSaves();

/** What is on screen while the User does something. */
interface Screen {
  goal?: typeof sofa;
  members?: typeof flat;
}

type Adjustment = typeof untouched;

const viewOfSofa = (adjustment: Adjustment, { goal = sofa, members = flat }: Screen = {}) =>
  adjustedView(goal, members, april, adjustment);

const typed = (adjustment: Adjustment, memberId: string, text: string, on?: Screen) =>
  typeIn(adjustment, { memberId, text }, viewOfSofa(adjustment, on).amounts);

const reset = (adjustment: Adjustment, memberIds: string[], on?: Screen) =>
  resetRows(adjustment, memberIds, viewOfSofa(adjustment, on).amounts);

/** Each row as `[name, field, amount, is customised]`. */
const rowsOf = (view: ReturnType<typeof adjustedView>) =>
  view.rows.map((row) => [row.member.name, row.text, row.amount, row.isCustomised]);

describe('an untouched Adjust', () => {
  it('shows what is saved, and has nothing to send', () => {
    const view = viewOfSofa(untouched, { goal: customised });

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
    const view = viewOfSofa(typed(untouched, 'olga', '100'));

    expect(view.total).toBe(16_250);
    expect(view.forecast).toStrictEqual({
      status: 'late',
      projectedMonth: '2026-11-01',
      monthsLate: 2,
    });
  });

  it('is the only row sent', () => {
    const view = viewOfSofa(typed(untouched, 'olga', '100'));

    expect(view.changed).toStrictEqual([{ memberId: 'olga', amountCents: 10_000 }]);
    expect(rowsOf(view)).toStrictEqual([
      ['Olga', '100', 10_000, true],
      ['Mel', '62.50', 6250, false],
    ]);
  });

  it('is not sent when it is back at what Income Split gives', () => {
    const view = viewOfSofa(typed(untouched, 'olga', '187.50'));

    expect(view.changed).toStrictEqual([]);
    expect(view.rows[0]?.isCustomised).toBe(false);
  });

  it('keeps a customised row customised at what Income Split gives', () => {
    const on = { goal: customised };

    const view = viewOfSofa(typed(untouched, 'mel', '62.5', on), on);

    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: 6250 }]);
  });

  it.each(['', '-1', '1.005'])('that reads "%s" keeps the preview, and says so', (text) => {
    const on = { goal: customised };

    const view = viewOfSofa(typed(typed(untouched, 'olga', text, on), 'mel', text, on), on);

    expect(view.wrong).toBe('Enter a valid non-negative amount for Olga, Mel.');
    expect(view.rows.map((row) => [row.isWrong, row.text, row.amount])).toStrictEqual([
      [true, text, 18_750],
      [true, text, 1000],
    ]);
  });
});

describe('when what is loaded changes under an open Adjust', () => {
  it('a row typed back to its amount follows a new income, and isn’t sent', () => {
    const back = typed(typed(untouched, 'mel', '50'), 'mel', '62.50');

    const view = viewOfSofa(back, { members: afterRaise });

    expect(view.changed).toStrictEqual([]);
    expect(rowsOf(view)[1]).toStrictEqual(['Mel', '125.00', 12_500, false]);
  });

  it('a customised row typed back follows its Member’s new amount', () => {
    const back = typed(untouched, 'mel', '10.00', { goal: customised });

    const view = viewOfSofa(back, { goal: melSaves(2000) });

    expect(view.changed).toStrictEqual([]);
    expect(rowsOf(view)[1]).toStrictEqual(['Mel', '20.00', 2000, true]);
  });

  it('a row that was really changed still wins', () => {
    const changed = typed(untouched, 'mel', '50', { goal: customised });

    const view = viewOfSofa(changed, { goal: melSaves(2000) });

    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: 5000 }]);
  });

  it('a row typed again after that wins, even at what it first held', () => {
    const on = { goal: melSaves(2000) };
    const changed = typed(untouched, 'mel', '50', { goal: customised });

    const view = viewOfSofa(typed(changed, 'mel', '10', on), on);

    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: 1000 }]);
  });

  it('a Reset on rows with nothing to reset leaves a later amount alone', () => {
    const pressed = reset(untouched, ['olga', 'mel']);

    const view = viewOfSofa(pressed, { goal: customised });

    expect(view.changed).toStrictEqual([]);
    expect(rowsOf(view)[1]).toStrictEqual(['Mel', '10.00', 1000, true]);
  });

  it('a Reset on a customised row still wins', () => {
    const pressed = reset(untouched, ['mel'], { goal: customised });

    const view = viewOfSofa(pressed, { goal: melSaves(2000) });

    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: null }]);
  });

  it('a row that asks for Income Split shows what that gives now', () => {
    const on = { goal: customised };
    const back = typed(reset(untouched, ['mel'], on), 'mel', '62.50', on);

    const view = viewOfSofa(back, { goal: customised, members: afterRaise });

    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: null }]);
    expect(rowsOf(view)[1]).toStrictEqual(['Mel', '125.00', 12_500, false]);
  });
});

describe('Reset to Income Split', () => {
  it('puts the rows back on the calculated amounts, and sends the customised ones', () => {
    const on = { goal: customised };

    const view = viewOfSofa(reset(untouched, ['olga', 'mel'], on), on);

    expect(rowsOf(view)).toStrictEqual([
      ['Olga', '187.50', 18_750, false],
      ['Mel', '62.50', 6250, false],
    ]);
    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: null }]);
  });

  it('leaves the rows that it isn’t given', () => {
    const on = { goal: customised };
    const before = typed(untouched, 'olga', '100', on);

    const view = viewOfSofa(reset(before, ['mel'], on), on);

    expect(view.changed).toStrictEqual([
      { memberId: 'olga', amountCents: 10_000 },
      { memberId: 'mel', amountCents: null },
    ]);
  });

  it('can be undone, with what was typed before it', () => {
    const before = typed(untouched, 'olga', '100');
    const pressed = reset(before, ['olga', 'mel']);

    expect(pressed.beforeReset).not.toBeNull();
    expect(undoReset(pressed)).toStrictEqual(before);
  });

  it('can still be undone after being pressed twice', () => {
    const before = typed(untouched, 'olga', '100');
    const twice = reset(reset(before, ['olga', 'mel']), ['olga', 'mel']);

    expect(undoReset(twice)).toStrictEqual(before);
  });

  it('can be typed over, and a row back at the calculated amount stays reset', () => {
    const on = { goal: customised };
    const pressed = reset(untouched, ['mel'], on);

    const view = viewOfSofa(typed(pressed, 'mel', '62.50', on), on);

    expect(view.changed).toStrictEqual([{ memberId: 'mel', amountCents: null }]);
  });
});

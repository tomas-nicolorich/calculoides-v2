// What a Savings Goal's card shows, from the goal as saved and the Current
// Period's Members.
import { describe, expect, it } from 'vitest';
import { lookOf, viewOf } from './goal-view.ts';

const april = '2026-04-01';

const olga = { id: 'olga', name: 'Olga', income: 300_000, isFormer: false, isSelf: true };
const mel = { id: 'mel', name: 'Mel', income: 100_000, isFormer: false, isSelf: false };
const flat = [olga, mel];

/** €1,000 more by September leaves May to August to save in. */
const sofa = {
  id: 'sofa',
  name: 'Sofa',
  icon: 'sofa',
  targetCents: 125_000,
  currentCents: 25_000,
  targetMonth: '2026-09-01',
  customised: [] as { memberId: string; amountCents: number }[],
};

/** Each row as `[name, percentage, amount, colour]`. */
const rowsOf = (...[goal, members]: [typeof sofa, typeof flat]) =>
  viewOf(goal, members, april).rows.map(({ member, percentage, amount, colorIndex }) => [
    member.name,
    percentage,
    amount,
    colorIndex,
  ]);

describe('the Contributions of a card', () => {
  it('follow Income Split', () => {
    expect(rowsOf(sofa, flat)).toStrictEqual([
      ['Olga', 75, 18_750, 0],
      ['Mel', 25, 6250, 1],
    ]);
    expect(viewOf(sofa, flat, april).total).toBe(25_000);
  });

  it('change when an income changes', () => {
    expect(rowsOf(sofa, [olga, { ...mel, income: 300_000 }])).toStrictEqual([
      ['Olga', 50, 12_500, 0],
      ['Mel', 50, 12_500, 1],
    ]);
  });

  it('are split among those who are left, who keep their colours', () => {
    expect(rowsOf(sofa, [{ ...olga, isFormer: true }, mel])).toStrictEqual([
      ['Mel', 100, 25_000, 1],
    ]);
  });

  it('show a customised one as saved', () => {
    const customised = [{ memberId: 'mel', amountCents: 1000 }];

    expect(rowsOf({ ...sofa, customised }, flat)).toStrictEqual([
      ['Olga', 75, 18_750, 0],
      ['Mel', 25, 1000, 1],
    ]);
  });

  it('mark no amount as customised once the goal is reached', () => {
    const customised = [{ memberId: 'mel', amountCents: 1000 }];
    const marks = (currentCents: number) =>
      viewOf({ ...sofa, currentCents, customised }, flat, april).rows.map(
        (row) => row.isCustomised,
      );

    expect(marks(25_000)).toStrictEqual([false, true]);
    expect(marks(125_000)).toStrictEqual([false, false]);
  });

  it('ask for the whole remainder once the month has arrived', () => {
    const arrived = { ...sofa, targetMonth: '2026-04-01' };

    const view = viewOf(arrived, flat, april);

    expect(view.total).toBe(100_000);
    expect(view.forecast).toStrictEqual({
      status: 'late',
      projectedMonth: '2026-05-01',
      monthsLate: 1,
    });
  });
});

describe('what a card says about its forecast', () => {
  it('is On Track, with the Projected Date', () => {
    expect(lookOf({ status: 'on-track', projectedMonth: '2026-08-01' })).toMatchObject({
      badge: 'On Track',
      projected: 'August 2026',
      meter: 'under',
    });
  });

  it('counts the months it is late', () => {
    const late = { status: 'late', projectedMonth: '2027-02-01', monthsLate: 5 } as const;

    expect(lookOf(late)).toMatchObject({
      badge: 'Delayed 5mo',
      projected: 'February 2027',
      meter: 'near',
    });
  });

  it('says that it will never finish', () => {
    expect(lookOf({ status: 'never' })).toMatchObject({
      badge: 'Never',
      projected: 'Never',
      meter: 'over',
    });
  });

  it('has no Projected Date once reached', () => {
    expect(lookOf({ status: 'reached' })).toMatchObject({
      badge: 'Reached',
      projected: '—',
      meter: 'under',
    });
  });
});

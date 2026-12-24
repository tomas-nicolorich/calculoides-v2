import { describe, expect, it } from 'vitest';
import { goalFigures, membersOverCeiling } from './savings.ts';

/** Members from their incomes by ID, to keep the cases short. */
const membersOf = (incomes: Record<string, number>) =>
  Object.entries(incomes).map(([id, income]) => ({ id, income }));
const mapOf = <Value>(values: Record<string, Value>) => new Map(Object.entries(values));
/** A goal with nothing saved yet, unless said otherwise. */
const goalOf = (
  target: number,
  targetMonth: string,
  parts: { currentAmount?: number; customised?: Record<string, number> } = {},
) => ({
  target,
  targetMonth,
  currentAmount: parts.currentAmount ?? 0,
  customised: mapOf(parts.customised ?? {}),
});

const december = '2026-12-01';
const oneMember = membersOf({ a: 100_000 });

describe('a Savings Goal', () => {
  // January to May are the five months to save in.
  it('asks in December for €200 a month to have €1,000 by June, and ends in May', () => {
    const goal = goalOf(150_000, '2027-06-01', { currentAmount: 50_000 });
    const figures = goalFigures(goal, oneMember, december);

    expect(figures.contributions).toEqual(mapOf({ a: 20_000 }));
    expect(figures.forecast).toEqual({ status: 'on-track', projectedMonth: '2027-05-01' });
  });

  it('rounds the monthly total up: €100 over 3 months asks for €33.34', () => {
    const figures = goalFigures(goalOf(10_000, '2027-04-01'), oneMember, december);

    expect(figures.contributions).toEqual(mapOf({ a: 3334 }));
    expect(figures.forecast).toEqual({ status: 'on-track', projectedMonth: '2027-03-01' });
  });

  // €27,100 from July 2026 to August 2027: 12 months, not 13.
  it('leaves out this month and the target month over more than a year', () => {
    const goal = goalOf(2_710_000, '2027-08-01');
    const figures = goalFigures(goal, oneMember, '2026-07-01');

    expect(figures.contributions).toEqual(mapOf({ a: 225_834 }));
    expect(figures.forecast).toEqual({ status: 'on-track', projectedMonth: '2027-07-01' });
  });
});

describe('a goal with no full month left', () => {
  const projectedMonth = '2027-01-01';

  it.each([
    ['next month', '2027-01-01', { status: 'on-track', projectedMonth }],
    ['this month', '2026-12-01', { status: 'late', projectedMonth, monthsLate: 1 }],
    ['past', '2026-09-01', { status: 'late', projectedMonth, monthsLate: 4 }],
  ])('asks for the whole remainder at once when the target is %s', (_, targetMonth, forecast) => {
    const goal = goalOf(120_000, targetMonth, { currentAmount: 20_000 });
    const figures = goalFigures(goal, membersOf({ a: 60_000, b: 40_000 }), december);

    expect(figures.contributions).toEqual(mapOf({ a: 60_000, b: 40_000 }));
    expect(figures.forecast).toEqual(forecast);
  });
});

// €1,000 to save from January to April: Income Split asks for €150 and €100.
const goalWith = (customised: Record<string, number>) =>
  goalOf(120_000, '2027-05-01', { currentAmount: 20_000, customised });

describe('customised Contributions', () => {
  const members = membersOf({ a: 60_000, b: 40_000 });

  it('replace the calculated ones, and the rest stay as calculated', () => {
    expect(goalFigures(goalWith({ b: 99_900 }), members, december).contributions).toEqual(
      mapOf({ a: 15_000, b: 99_900 }),
    );
    expect(goalFigures(goalWith({ a: 0 }), members, december).contributions).toEqual(
      mapOf({ a: 0, b: 10_000 }),
    );
  });

  it('are left out for someone who is no longer a Member', () => {
    expect(goalFigures(goalWith({ gone: 5000 }), members, december).contributions).toEqual(
      mapOf({ a: 15_000, b: 10_000 }),
    );
  });
});

/** The forecast for a goal of `target`, saved by one Member at `monthly`. */
const forecastOf = (target: number, monthly: number, targetMonth: string) =>
  goalFigures(goalOf(target, targetMonth, { customised: { a: monthly } }), oneMember, december)
    .forecast;

describe('the Projected Date', () => {
  it('is the month of the last Contribution needed, counting from next month', () => {
    expect(forecastOf(800_000, 80_000, '2028-01-01')).toEqual({
      status: 'on-track',
      projectedMonth: '2027-10-01',
    });
    // One cent more needs one month more.
    expect(forecastOf(800_001, 80_000, '2028-01-01')).toEqual({
      status: 'on-track',
      projectedMonth: '2027-11-01',
    });
  });

  it('is On Track up to the target month, and late by the months after it', () => {
    expect(forecastOf(100_000, 20_000, '2027-05-01')).toEqual({
      status: 'on-track',
      projectedMonth: '2027-05-01',
    });
    expect(forecastOf(120_000, 20_000, '2027-05-01')).toEqual({
      status: 'late',
      projectedMonth: '2027-06-01',
      monthsLate: 1,
    });
    expect(forecastOf(500_000, 20_000, '2027-05-01')).toEqual({
      status: 'late',
      projectedMonth: '2029-01-01',
      monthsLate: 20,
    });
  });

  // 1 cent a month for €1,200 takes 120,000 months, which is 10,000 years.
  it('counts past the year 9999', () => {
    expect(forecastOf(120_000, 1, '2027-05-01')).toEqual({
      status: 'late',
      projectedMonth: '12026-12-01',
      monthsLate: 119_995,
    });
  });

  it('is never when nothing is being saved', () => {
    expect(forecastOf(100_000, 0, '2027-05-01')).toEqual({ status: 'never' });
    expect(goalFigures(goalOf(100_000, '2027-05-01'), [], december).forecast).toEqual({
      status: 'never',
    });
  });
});

describe('a goal that is already reached', () => {
  it.each([
    ['met', 100_000],
    ['passed', 150_000],
  ])('asks for nothing when the target is %s, customised or not', (_, currentAmount) => {
    const goal = goalOf(100_000, '2026-09-01', { currentAmount, customised: { b: 5000 } });
    const figures = goalFigures(goal, membersOf({ a: 60_000, b: 40_000 }), december);

    expect(figures.contributions).toEqual(mapOf({ a: 0, b: 0 }));
    expect(figures.forecast).toEqual({ status: 'reached' });
  });
});

describe("at Postgres's integer limit", () => {
  const largest = 2_147_483_647;

  it('splits to the cent', () => {
    const members = membersOf({ a: largest, b: largest, c: largest });
    const figures = goalFigures(goalOf(largest, '2027-01-01'), members, december);

    expect(figures.contributions).toEqual(
      mapOf({ a: 715_827_883, b: 715_827_882, c: 715_827_882 }),
    );
  });

  it('rounds the monthly total up', () => {
    const figures = goalFigures(goalOf(largest, '2027-03-01'), oneMember, december);

    expect(figures.contributions).toEqual(mapOf({ a: 1_073_741_824 }));
    expect(figures.forecast).toEqual({ status: 'on-track', projectedMonth: '2027-02-01' });
  });
});

describe('the savings ceiling', () => {
  // A Remaining Balance of €600 and €400: a €1,000 category split in half,
  // after a Transfer of €100 from a to b.
  const currentPeriod = {
    members: membersOf({ a: 100_000, b: 100_000 }),
    categories: [{ id: 'groceries', amount: 100_000, appliesTo: 'everyone' as const }],
    transfers: [{ categoryId: 'groceries', giverId: 'a', receiverId: 'b', amount: 10_000 }],
    expenses: [],
  };

  it('covers the Contributions to all goals together', () => {
    const goals = [mapOf({ a: 40_000, b: 30_000 }), mapOf({ a: 20_001, b: 10_000 })];

    expect(membersOverCeiling(goals, currentPeriod)).toEqual(new Set(['a']));
  });

  it('can be reached exactly without going over', () => {
    const goals = [mapOf({ a: 60_000, b: 40_000 })];

    expect(membersOverCeiling(goals, currentPeriod)).toEqual(new Set());
  });

  it('is not passed by saving less', () => {
    const goals = [mapOf({ a: 59_999, b: 0 })];

    expect(membersOverCeiling(goals, currentPeriod)).toEqual(new Set());
  });
});

/** The Contributions to a goal that needs `monthly` in one month. */
const splitOf = (monthly: number, incomes: Record<string, number>) =>
  goalFigures(goalOf(monthly, '2027-02-01'), membersOf(incomes), december).contributions;

describe('Income Split', () => {
  it('follows the incomes', () => {
    expect(splitOf(25_000, { a: 60_000, b: 40_000 })).toEqual(mapOf({ a: 15_000, b: 10_000 }));
  });

  // Incomes of 29.06% and 70.94% show as 29.1% and 70.9%.
  it('splits by the incomes, not by the percentages with one decimal', () => {
    expect(splitOf(100_000, { a: 290_600, b: 709_400 })).toEqual(mapOf({ a: 29_060, b: 70_940 }));
  });

  // Their percentages are 33.4, 33.3 and 33.3.
  it('asks the same of Members with the same income', () => {
    expect(splitOf(30_000, { a: 100_000, b: 100_000, c: 100_000 })).toEqual(
      mapOf({ a: 10_000, b: 10_000, c: 10_000 }),
    );
  });

  // 6733.27, 11099.89 and 15499.85 cents: b and c lost the most.
  it('gives leftover cents to different Members, whoever lost most first', () => {
    expect(splitOf(33_333, { a: 202, b: 333, c: 465 })).toEqual(
      mapOf({ a: 6733, b: 11_100, c: 15_500 }),
    );
  });

  // Five shares of 20% of 100,004: each loses the same.
  it('stays within a cent of an exact split', () => {
    expect(splitOf(100_004, { e: 1, d: 1, c: 1, b: 1, a: 1 })).toEqual(
      mapOf({ a: 20_001, b: 20_001, c: 20_001, d: 20_001, e: 20_000 }),
    );
  });

  it('asks nothing of a Member with no income', () => {
    expect(splitOf(100_000, { a: 100_000, b: 0 })).toEqual(mapOf({ a: 100_000, b: 0 }));
  });

  it('divides equally when every Member has an income of 0', () => {
    expect(splitOf(30_000, { a: 0, b: 0, c: 0 })).toEqual(
      mapOf({ a: 10_000, b: 10_000, c: 10_000 }),
    );
  });

  it('has no Contribution without Members', () => {
    expect(splitOf(100_000, {})).toEqual(new Map());
  });
});

// The quotas that the comparison expects: the old app's `develop` calculation,
// with the one intended difference. Amounts are whole cents.
import { describe, expect, it } from 'vitest';
import { oldQuotas } from './old-quotas.ts';

/** Members `a`, `b` and so on, with these incomes. */
const earning = (...incomes: number[]) =>
  incomes.map((income, index) => ({ id: 'abcdefgh'.charAt(index), income }));

const quotas = (amount: number, ...incomes: number[]) =>
  Object.fromEntries(oldQuotas(amount, earning(...incomes)));

describe('the quotas of the old app', () => {
  it('splits by income, and gives the cent left over to who lost the most by rounding', () => {
    expect(quotas(10_000, 300_000, 200_000, 100_000)).toStrictEqual({
      a: 5000,
      b: 3333,
      c: 1667,
    });
  });

  it('breaks a tie by the higher income, and then by the lower ID', () => {
    // 1 and 3 parts of 2 cents both lose half a cent.
    expect(quotas(2, 100, 300)).toStrictEqual({ a: 0, b: 2 });
    expect(quotas(1, 100, 100)).toStrictEqual({ a: 1, b: 0 });
    // By the ID, not by who comes first in the list.
    const outOfOrder = oldQuotas(1, earning(100, 100).toReversed());
    expect(Object.fromEntries(outOfOrder)).toStrictEqual({ a: 1, b: 0 });
  });

  it('gives a Member without an income nothing', () => {
    expect(quotas(10_001, 0, 100_000, 100_000)).toStrictEqual({ a: 0, b: 5001, c: 5000 });
  });

  it('splits equally when nobody responsible has an income, where the old app gave €0', () => {
    expect(quotas(10_000, 0, 0, 0)).toStrictEqual({ a: 3334, b: 3333, c: 3333 });
  });

  it('gives nobody anything when nobody is responsible', () => {
    expect(quotas(10_000)).toStrictEqual({});
  });

  it('is exact with the largest amounts and incomes', () => {
    const most = 2_147_483_647;

    expect(quotas(most, most, most)).toStrictEqual({ a: 1_073_741_824, b: 1_073_741_823 });
  });
});

// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { monthlyPlan, monthlyReport } from '../../../calculations/documents.ts';
import { resultsOf } from '../../../calculations/results.ts';
import { CategoriesTable } from './figure-tables.tsx';

// Incomes of 1 to 7 parts, so that each quota of €280 says whose it is: €10 to €70.
const members = ['Ana', 'Bea', 'Cem', 'Dan', 'Eva', 'Fay', 'Gil'].map((name, index) => ({
  id: name,
  name,
  income: (index + 1) * 1000,
  isFormer: false,
  isSelf: false,
}));
const period = {
  members,
  categories: [
    {
      id: 'rent',
      name: 'Rent',
      amount: 28_000,
      appliesTo: 'everyone' as const,
      showsAmountsOwed: false,
    },
  ],
  transfers: [],
  expenses: [],
};
const month = { ...period, results: resultsOf(period) };

/** The text of every cell, by table and row. */
const tables = () =>
  screen.getAllByRole('table').map((table) =>
    within(table)
      .getAllByRole('row')
      .map((row) => [...row.children].map((cell) => cell.textContent)),
  );

/** A table's three rows: the column names, Rent and the totals. */
function table(amounts: [name: string, cell: string][], quotas: [name: string, cell: string][]) {
  const columns = [...amounts, ...quotas];
  const cells = columns.map(([, cell]) => cell);
  return [
    ['Category', ...columns.map(([name]) => name)],
    ['Rent', ...cells],
    ['Total', ...cells],
  ];
}

const quotasOf = (names: string[], from: number): [string, string][] =>
  names.map((name, index) => [`${name}'s quota`, `€${(from + index) * 10}.00`]);

describe('the Budget Categories of a printed document with many Members', () => {
  it('go on in a second table after five Members in the Monthly Plan', () => {
    render(<CategoriesTable members={members} figures={monthlyPlan(month)} />);

    const amounts: [string, string][] = [['Amount', '€280.00']];
    expect(tables()).toStrictEqual([
      table(amounts, quotasOf(['Ana', 'Bea', 'Cem', 'Dan', 'Eva'], 1)),
      table(amounts, quotasOf(['Fay', 'Gil'], 6)),
    ]);
  });

  it('go on after four in the Monthly Report, which has a column more', () => {
    render(<CategoriesTable members={members} figures={monthlyReport(month)} />);

    const amounts: [string, string][] = [
      ['Amount', '€280.00'],
      ['Spent', '€0.00'],
    ];
    expect(tables()).toStrictEqual([
      table(amounts, quotasOf(['Ana', 'Bea', 'Cem', 'Dan'], 1)),
      table(amounts, quotasOf(['Eva', 'Fay', 'Gil'], 5)),
    ]);
  });
});

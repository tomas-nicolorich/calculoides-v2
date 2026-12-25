// The tables of both documents: the Members, and the Budget Categories with each
// Member's quota. The Monthly Report's figures add columns to them.
import type { ReactElement } from 'react';
import type { monthlyPlan, monthlyReport } from '../../../calculations/documents.ts';
import { formatMoney, formatPercentage, roundedUpQuotient } from '../../../money/money.ts';
import { printedName } from '../../member-names.ts';
import type { Budget, Category } from '../../month/queries.ts';
import { standing } from '../../standing.ts';
import { type Column, DocumentSection, DocumentTable } from './document-table.tsx';

type Figures =
  | ReturnType<typeof monthlyPlan<Category>>
  | ReturnType<typeof monthlyReport<Category>>;

/** As many columns of amounts as fit the page with seven figures in one piece. */
const amountsPerTable = 6;

/** "€301.87 under quota", with the amount kept in one piece. */
function Settlement({ cents }: { cents: number }): ReactElement {
  return (
    <>
      <span className="whitespace-nowrap">{formatMoney(Math.abs(cents))}</span>{' '}
      {standing(cents).text}
    </>
  );
}

function figureCells(figures: Figures['memberTotals']) {
  const cells = [
    formatMoney(figures.income),
    formatPercentage(figures.incomePercentage),
    formatMoney(figures.quota),
    formatMoney(figures.left),
  ];
  return 'paid' in figures
    ? [...cells, formatMoney(figures.paid), <Settlement key="" cents={figures.settlement} />]
    : cells;
}

export function MembersTable({
  members,
  figures,
}: {
  members: Budget['members'];
  figures: Figures;
}): ReactElement {
  const names = [
    'Income',
    'Income Percentage',
    'Quota',
    'Left after quota',
    ...('paid' in figures.memberTotals ? ['Paid', 'Settlement'] : []),
  ];
  const columns = [
    { name: 'Member', width: 'w-[18%]' },
    ...names.map((name) => ({ name, isNumber: true })),
  ];
  const own = new Map(members.map((member) => [member.id, member]));
  const rows = figures.members.map((member) => {
    const named = own.get(member.id);
    if (named === undefined) {
      throw new Error('The month has figures for someone it doesn’t count.');
    }
    return {
      key: member.id,
      cells: [printedName(named), ...figureCells(member)],
    };
  });

  return (
    <DocumentSection title="Members">
      <DocumentTable
        columns={columns}
        rows={rows}
        totals={['Total', ...figureCells(figures.memberTotals)]}
      />
    </DocumentSection>
  );
}

function amountCells(figures: Figures['categoryTotals']) {
  const amount = formatMoney(figures.amount);
  return 'spent' in figures ? [amount, formatMoney(figures.spent)] : [amount];
}

export function CategoriesTable({
  members,
  figures: { categories, categoryTotals },
}: {
  members: Budget['members'];
  figures: Figures;
}): ReactElement {
  const amounts: Column[] = [
    { name: 'Category', width: 'w-[22%]' },
    { name: 'Amount', isNumber: true },
    ...('spent' in categoryTotals ? [{ name: 'Spent', isNumber: true }] : []),
  ];
  // With many Members, their quotas go on in further tables, under the same categories.
  const membersPerTable = amountsPerTable - (amounts.length - 1);
  const starts = Array.from(
    { length: roundedUpQuotient(members.length, membersPerTable) },
    (_value, index) => index * membersPerTable,
  );

  return (
    <DocumentSection title="Budget Categories">
      <div className="space-y-4">
        {starts.map((start) => {
          const shown = members.slice(start, start + membersPerTable);
          // One for each Member, in their order.
          const quotaCells = (quotas: number[]) =>
            quotas.slice(start, start + membersPerTable).map((quota) => formatMoney(quota));
          return (
            <DocumentTable
              key={start}
              columns={[
                ...amounts,
                ...shown.map((member) => ({
                  key: member.id,
                  name: `${member.name}'s quota`,
                  isNumber: true,
                })),
              ]}
              rows={categories.map((category) => ({
                key: category.id,
                cells: [category.name, ...amountCells(category), ...quotaCells(category.quotas)],
              }))}
              totals={[
                'Total',
                ...amountCells(categoryTotals),
                ...quotaCells(categoryTotals.quotas),
              ]}
            />
          );
        })}
      </div>
    </DocumentSection>
  );
}

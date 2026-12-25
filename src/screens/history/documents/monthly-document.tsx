// The Monthly Plan and the Monthly Report as they go on paper. No screen shows
// them: they are in the month's page for the browser to print.
import type { ReactElement } from 'react';
import { monthlyPlan, monthlyReport } from '../../../calculations/documents.ts';
import { monthAndYear, shortDate } from '../../../calendar/months.ts';
import type { FullMonth } from '../../month/queries.ts';
import { outOfDate } from '../../ui/load-error.tsx';
import { CategoriesTable, MembersTable } from './figure-tables.tsx';
import { AmountsOwedTable, ExpensesTable, TransfersTable } from './record-tables.tsx';

export type DocumentKind = 'plan' | 'report';

export const documentNames: Record<DocumentKind, string> = {
  plan: 'Monthly Plan',
  report: 'Monthly Report',
};

export function MonthlyDocument({
  kind,
  groupName,
  month,
  printedOn,
  isStale,
  data,
}: {
  kind: DocumentKind;
  groupName: string;
  month: string;
  /** The day it is printed, like `2026-03-15`. */
  printedOn: string;
  /** The last load failed, so `data` is from before. */
  isStale: boolean;
  data: FullMonth;
}): ReactElement {
  const { budget } = data;
  const figures = kind === 'report' ? monthlyReport(budget) : monthlyPlan(budget);
  return (
    <article
      aria-label={documentNames[kind]}
      className="hidden text-[9pt] leading-snug text-black print:block"
    >
      {isStale && <p className="mb-2 font-semibold">{outOfDate}</p>}
      <header className="flex items-end justify-between gap-6 border-b-2 border-black pb-2">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="text-[11pt] font-medium">{groupName}</p>
          <h1 className="text-[20pt] font-semibold">{monthAndYear(month)}</h1>
        </div>
        <div className="flex-none text-right">
          <p className="text-[12pt] font-semibold">{documentNames[kind]}</p>
          <p>Printed on {shortDate(printedOn)}</p>
        </div>
      </header>
      <MembersTable members={budget.members} figures={figures} />
      <CategoriesTable members={budget.members} figures={figures} />
      {kind === 'report' && (
        <>
          <AmountsOwedTable budget={budget} />
          <ExpensesTable data={data} />
          <TransfersTable data={data} />
        </>
      )}
    </article>
  );
}

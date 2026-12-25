// What follows from a month's figures on its page: its totals, where each Member
// stands, who pays whom and the Budget Categories.
import type { ReactElement } from 'react';
import { periodTotals } from '../../calculations/period.ts';
import { formatMoney } from '../../money/money.ts';
import { AmountsOwedList } from '../amounts-owed/amounts-owed-list.tsx';
import { listedAmountsOwed } from '../amounts-owed/amounts-owed.ts';
import { CategoryList } from '../categories/category-list.tsx';
import type { FullMonth } from '../month/queries.ts';
import { Card } from '../ui/card.tsx';
import { StatFigure } from '../ui/stat-figure.tsx';
import { TitledCard } from '../ui/titled-card.tsx';
import { Balances } from './balances.tsx';

function Totals({ budget }: { budget: FullMonth['budget'] }): ReactElement {
  const totals = periodTotals(budget);
  const unspent = totals.budget - totals.spent;
  return (
    <Card>
      <div className="grid gap-6 sm:grid-cols-3">
        <StatFigure label="Budget" value={formatMoney(totals.budget)} />
        <StatFigure label="Spent" value={formatMoney(totals.spent)} />
        <StatFigure label="Unspent" value={formatMoney(unspent)} negative={unspent < 0} />
      </div>
    </Card>
  );
}

export function MonthFigures({
  groupId,
  data: { budget, isCurrent, isArchived },
}: {
  groupId: string;
  data: FullMonth;
}): ReactElement {
  const owed = listedAmountsOwed(budget);
  return (
    <>
      <Totals budget={budget} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <TitledCard title={isArchived ? 'Settlements' : 'Balances so far'}>
            <Balances budget={budget} />
          </TitledCard>
          {owed !== null && (
            <TitledCard title="Who pays whom">
              <AmountsOwedList owed={owed} />
            </TitledCard>
          )}
        </div>
        <div className="min-w-0">
          <TitledCard title="Budget Categories">
            <CategoryList groupId={groupId} budget={budget} isCurrent={isCurrent} changes={null} />
          </TitledCard>
        </div>
      </div>
    </>
  );
}

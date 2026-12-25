// What an open category shows: a tile for each Member of the month.
import type { CSSProperties, ReactElement } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { categoryLines, spendState, type CategoryLine } from '../../calculations/category.ts';
import { formatMoney, formatPercentage } from '../../money/money.ts';
import { nameParts } from '../member-names.ts';
import type { Budget, Category, Member } from '../month/queries.ts';
import { partiesOf } from '../transfers/transfer-draft.ts';
import { Avatar, memberColour } from '../ui/avatar.tsx';
import { cn } from '../ui/cn.ts';
import { ProgressMeter } from '../ui/progress-meter.tsx';

const leftColours = {
  under: 'text-brand-income',
  near: 'text-brand-transfer',
  over: 'text-brand-expense',
};

/** The Member's Income Percentage in the category, in their colour. */
function IncomePercentage({
  line,
  colorIndex,
}: {
  line: CategoryLine;
  colorIndex: number;
}): ReactElement | null {
  if (!line.isIncluded) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">Not included</span>;
  }
  if (line.percentage === null) {
    return null;
  }
  const colour = memberColour(colorIndex);
  return (
    <span
      className="member-pill-text rounded-full px-2 py-0.5 font-mono text-xs tnum"
      style={
        {
          '--pill-color': colour,
          backgroundColor: `color-mix(in srgb, ${colour} 14%, transparent)`,
        } as CSSProperties
      }
    >
      {formatPercentage(line.percentage)}
    </span>
  );
}

/** Records a Transfer from this Member's row. */
function TransferButton({ name, onClick }: { name: string; onClick: () => void }): ReactElement {
  return (
    <button
      type="button"
      title="Initiate Transfer"
      aria-label={`Transfer from ${name}`}
      onClick={onClick}
      className="cursor-pointer rounded p-1.5 text-brand-transfer hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-transfer dark:hover:bg-slate-800"
    >
      <ArrowRightLeft size={14} aria-hidden="true" />
    </button>
  );
}

function MemberQuota({
  member,
  line,
  colorIndex,
  onTransfer,
}: {
  member: Member;
  line: CategoryLine;
  colorIndex: number;
  /** `null` where the User can record no Transfer from this row. */
  onTransfer: (() => void) | null;
}): ReactElement {
  const state = spendState(line.spent, line.quota);
  const { first, rest } = nameParts(member.name);
  return (
    <li className="space-y-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/40">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          <Avatar size="xs" name={member.name} colorIndex={colorIndex} />
          {/* Phones have room for the first name only, beside the Transfer button. */}
          <span className="truncate">
            {first}
            {rest !== '' && <span className="max-sm:hidden"> {rest}</span>}
          </span>
        </span>
        <span className="flex flex-none items-center gap-2">
          {onTransfer !== null && <TransferButton name={member.name} onClick={onTransfer} />}
          <IncomePercentage line={line} colorIndex={colorIndex} />
          <span className="font-mono text-sm font-medium tnum">{formatMoney(line.quota)}</span>
        </span>
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Spent: <span className="font-mono tnum">{formatMoney(line.spent)}</span>
        </span>
        <span className={cn('font-mono font-medium tnum', leftColours[state])}>
          {line.left < 0 ? `${formatMoney(-line.left)} over` : `${formatMoney(line.left)} left`}
        </span>
      </div>
      <ProgressMeter
        value={line.spent}
        max={line.quota}
        state={state}
        label={`Spent by ${member.name}`}
      />
    </li>
  );
}

export function CategoryQuotas({
  category,
  budget,
  onTransfer,
}: {
  category: Category;
  budget: Budget;
  /** Records a Transfer from a Member, or `null` in a month that takes none. */
  onTransfer: ((giver: Member) => void) | null;
}): ReactElement {
  // Someone needs quota to give, and the User someone to name with them.
  const givesFrom = (member: Member, line: CategoryLine) =>
    onTransfer !== null && line.quota > 0 && partiesOf(budget, member.id).receivers.length > 0
      ? () => {
          onTransfer(member);
        }
      : null;
  // In the month's order of Members, which gives each their colour.
  const lines = categoryLines(category, budget, budget.results.quotas);
  return (
    <ul aria-label={`${category.name} per Member`} className="space-y-2">
      {budget.members.map((member, index) => {
        const line = lines[index];
        return line === undefined ? null : (
          <MemberQuota
            key={member.id}
            member={member}
            line={line}
            colorIndex={index}
            onTransfer={givesFrom(member, line)}
          />
        );
      })}
    </ul>
  );
}

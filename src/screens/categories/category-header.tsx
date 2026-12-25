// The part of a category that shows while it is closed, which opens and closes it.
import type { ReactElement } from 'react';
import { ChevronDown } from 'lucide-react';
import { spendState } from '../../calculations/category.ts';
import { categoryFigures } from '../../calculations/period.ts';
import { formatMoney, wholePercentage } from '../../money/money.ts';
import { Badge } from '../ui/badge.tsx';
import { CategoryIcon } from '../ui/category-icon.tsx';
import { cn } from '../ui/cn.ts';
import { ProgressMeter } from '../ui/progress-meter.tsx';
import type { Budget, Category } from '../month/queries.ts';

export function CategoryHeader({
  category,
  budget,
  isCurrent,
  showsSpent,
  open,
  detailsId,
  onToggle,
}: {
  category: Category;
  /** The month the category is in. */
  budget: Budget;
  isCurrent: boolean;
  /** The amount reads "€80.00 of €100.00". */
  showsSpent: boolean;
  open: boolean;
  /** Of what opens. */
  detailsId: string;
  onToggle: () => void;
}): ReactElement {
  const { spent } = categoryFigures(category, budget);
  const nobody = category.appliesTo !== 'everyone' && category.appliesTo.length === 0;

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={open ? detailsId : undefined}
      onClick={onToggle}
      className="flex w-full cursor-pointer items-center gap-3 px-6 py-4 text-left md:px-4 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-balance dark:hover:bg-slate-800/40"
    >
      <CategoryIcon icon={category.icon} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-slate-900 dark:text-white [overflow-wrap:anywhere]">
              {category.name}
            </span>
            {nobody && <Badge>No Members selected</Badge>}
            {/* In a past month an Ending Category looks like any other. */}
            {isCurrent && category.isEnding && <Badge tone="transfer">Ends this month</Badge>}
          </span>
          <span className="flex-none font-mono text-xs leading-6 text-slate-400 tnum">
            {showsSpent
              ? `${formatMoney(spent)} of ${formatMoney(category.amount)}`
              : formatMoney(category.amount)}
          </span>
        </span>
        <span className="mt-2 block">
          <ProgressMeter
            value={spent}
            max={category.amount}
            state={spendState(spent, category.amount)}
            label={`Spent in ${category.name}`}
            text={`${wholePercentage(spent, category.amount)}% spent`}
          />
        </span>
      </span>
      <ChevronDown
        size={18}
        aria-hidden="true"
        className={cn(
          'flex-none text-slate-400 transition-transform duration-200',
          open && 'rotate-180',
        )}
      />
    </button>
  );
}

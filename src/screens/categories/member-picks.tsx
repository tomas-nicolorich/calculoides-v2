// Which Members a category applies to, as buttons that are on or off.
import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import type { Category, Member } from '../month/queries.ts';
import { cn } from '../ui/cn.ts';
import { picksOf, reachOf, toggled, type Picked } from './category-draft.ts';

const rules = {
  everyone: 'Everyone. People who join later are added.',
  subset: "Only these Members. People who join later aren't added.",
  nobody: 'Select at least one Member.',
};

/** The Former Members who are in the category until the month ends. */
function staying(category: Category | null, members: Member[]): string {
  const names = members
    .filter(
      (member) =>
        member.isFormer &&
        category !== null &&
        (category.appliesTo === 'everyone' || category.appliesTo.includes(member.id)),
    )
    .map((member) => member.name);
  return names.join(', ');
}

export function MemberPicks({
  picked,
  category,
  members,
  disabled,
  onPick,
}: {
  /** `null` while no button was pressed on a saved category. */
  picked: Picked | null;
  category: Category | null;
  members: Member[];
  disabled: boolean;
  onPick: (picked: Picked) => void;
}): ReactElement {
  const left = staying(category, members);
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">
        Members
      </legend>
      <div className="flex flex-wrap gap-2">
        {picksOf(picked, category, members).map(({ member, on }) => (
          <button
            key={member.id}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => {
              onPick(toggled(picked, category, members, member.id));
            }}
            className={cn(
              'inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance disabled:opacity-60',
              on
                ? 'border-brand-balance bg-brand-balance/10 text-brand-balance'
                : 'border-transparent bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
            )}
          >
            {on && <Check size={14} aria-hidden="true" className="flex-none" />}
            <span className="truncate">{member.name}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {rules[reachOf(picked, category, members)]}
      </p>
      {left !== '' && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Left this month, and in it until the month ends: {left}.
        </p>
      )}
    </fieldset>
  );
}

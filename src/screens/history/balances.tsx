// Where each Member of a month stands: what they paid against their quotas.
import type { ReactElement } from 'react';
import { settlementOf } from '../../calculations/period.ts';
import { memberResults } from '../../calculations/results.ts';
import { formatMoney } from '../../money/money.ts';
import type { Budget, Member } from '../month/queries.ts';
import { standing } from '../standing.ts';
import { Avatar } from '../ui/avatar.tsx';

function Balance({
  member,
  colorIndex,
  paid,
  quota,
}: {
  member: Member;
  colorIndex: number;
  paid: number;
  quota: number;
}): ReactElement {
  const { amount, text, color } = standing(settlementOf({ paid, quota }));
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="flex min-w-0 items-center gap-3">
        <Avatar name={member.name} colorIndex={colorIndex} />
        <span className="min-w-0 text-sm">
          <span className="block font-medium text-slate-900 dark:text-white [overflow-wrap:anywhere]">
            {member.name}
            {member.isFormer && (
              <span className="ml-1.5 text-xs font-normal text-slate-400 dark:text-slate-500">
                (Former)
              </span>
            )}
          </span>
          <span className="block font-mono text-xs text-slate-500 tnum dark:text-slate-400">
            Paid {formatMoney(paid)} of {formatMoney(quota)}
          </span>
        </span>
      </span>
      <span className="flex-none text-right">
        <span className="block font-mono font-semibold text-slate-900 tnum dark:text-white">
          {amount}
        </span>
        <span className={`text-xs font-medium ${color}`}>{text}</span>
      </span>
    </li>
  );
}

export function Balances({ budget }: { budget: Budget }): ReactElement {
  const resultOf = memberResults(budget.results);
  return (
    // No name of its own: the heading above says what these are.
    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
      {budget.members.map((member, index) => {
        const { paid, quota } = resultOf(member.id);
        return (
          <Balance key={member.id} member={member} colorIndex={index} paid={paid} quota={quota} />
        );
      })}
    </ul>
  );
}

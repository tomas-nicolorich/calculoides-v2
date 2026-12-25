// Changes incomes in place: a Member their own, and the Owner anyone's, several
// at once. Only the rows that were changed are sent.
import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { incomePercentages } from '../../calculations/period.ts';
import { monthAndYear } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { StatFigure } from '../ui/stat-figure.tsx';
import { IncomeRow, rowsOf, type Member } from './income-row.tsx';
import { useIncomeSave } from './use-income-save.ts';

export function IncomeEditor({
  groupId,
  month,
  isOwner,
  members,
  onClose,
}: {
  groupId: string;
  /** The current month, which the change starts with. */
  month: string;
  isOwner: boolean;
  members: Member[];
  onClose: () => void;
}): ReactElement {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const { save, pending, blocked, failure } = useIncomeSave(groupId, onClose);

  const rows = rowsOf(members, drafts, isOwner);
  // The preview keeps the saved income while a field isn't an amount.
  const preview = rows.map(({ member, typed }) => ({
    id: member.id,
    income: typed ?? member.income,
  }));
  const percentages = incomePercentages(preview);
  const total = preview.reduce((sum, member) => sum + member.income, 0);
  const wrong = rows.filter((row) => row.typed === null).map((row) => row.member.name);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (wrong.length > 0) {
      return;
    }
    const changed = rows.flatMap(({ member, typed }) =>
      typed === null || typed === member.income
        ? []
        : [{ memberId: member.id, incomeCents: typed }],
    );
    if (changed.length === 0) {
      onClose();
      return;
    }
    save(changed);
  }

  const message =
    wrong.length > 0 ? `Enter a valid non-negative income for ${wrong.join(', ')}.` : failure;

  return (
    // The messages here say what is wrong, instead of the browser's bubbles.
    <form noValidate onSubmit={submit} className="space-y-6">
      <p className="max-w-[60ch] text-xs text-slate-500 dark:text-slate-400">
        A change applies to the whole of {monthAndYear(month)} and to every month after it. Earlier
        months keep their incomes.
      </p>
      <StatFigure label="Total Group Income" value={formatMoney(total)} />
      <ul className="flex flex-col gap-3">
        {rows.map((row, index) => (
          <IncomeRow
            key={row.member.id}
            row={row}
            colorIndex={index}
            percentage={percentages.get(row.member.id) ?? 0}
            readOnly={pending}
            onType={(text) => {
              setDrafts((before) => ({ ...before, [row.member.id]: text }));
            }}
          />
        ))}
      </ul>
      {message !== null && <Alert>{message}</Alert>}
      <div className="flex gap-3">
        <Button variant="outline" className="flex-1" disabled={pending} onClick={onClose}>
          Close
        </Button>
        <Button type="submit" className="flex-1" disabled={pending || blocked || wrong.length > 0}>
          {pending ? 'Saving…' : 'Confirm'}
        </Button>
      </div>
    </form>
  );
}

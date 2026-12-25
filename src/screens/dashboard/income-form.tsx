// What a form of incomes holds and shows: the editor of the current month, and
// the Owner's correction of a past one.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { incomePercentages } from '../../calculations/period.ts';
import { formatMoney } from '../../money/money.ts';
import type { Member } from '../month/queries.ts';
import { StatFigure } from '../ui/stat-figure.tsx';
import { IncomeRow, rowsOf } from './income-row.tsx';

/** `isOwner` makes every Member's row a field, and otherwise only their own is. */
export function useIncomeForm(members: Member[], isOwner: boolean) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const rows = rowsOf(members, drafts, isOwner);
  const wrong = rows.filter((row) => row.typed === null).map((row) => row.member.name);

  return {
    rows,
    /** What is wrong with what was typed, or `null` when it can be saved. */
    wrong: wrong.length > 0 ? `Enter a valid non-negative income for ${wrong.join(', ')}.` : null,
    /** The rows that differ from what is saved, which are the ones to send. */
    changed: rows.flatMap(({ member, typed }) =>
      typed === null || typed === member.income
        ? []
        : [{ memberId: member.id, incomeCents: typed }],
    ),
    type: (memberId: string, text: string): void => {
      setDrafts((before) => ({ ...before, [memberId]: text }));
    },
  };
}

export function IncomeFields({
  form: { rows, type },
  readOnly,
}: {
  form: ReturnType<typeof useIncomeForm>;
  readOnly: boolean;
}): ReactElement {
  // The preview keeps the saved income while a field isn't an amount.
  const preview = rows.map(({ member, typed }) => ({
    id: member.id,
    income: typed ?? member.income,
  }));
  const percentages = incomePercentages(preview);
  const total = preview.reduce((sum, member) => sum + member.income, 0);

  return (
    <>
      <StatFigure label="Total Group Income" value={formatMoney(total)} />
      <ul className="flex flex-col gap-3">
        {rows.map((row, index) => (
          <IncomeRow
            key={row.member.id}
            row={row}
            colorIndex={index}
            percentage={percentages.get(row.member.id) ?? 0}
            readOnly={readOnly}
            onType={(text) => {
              type(row.member.id, text);
            }}
          />
        ))}
      </ul>
    </>
  );
}

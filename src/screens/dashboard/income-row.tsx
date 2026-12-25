// One Member's line in the income form.
import type { ReactElement } from 'react';
import {
  amountText,
  centsOf,
  formatMoney,
  formatPercentage,
  largestAmount,
} from '../../money/money.ts';
import type { fetchMonthMembers } from '../../server/months.functions.ts';
import { Avatar } from '../ui/avatar.tsx';
import { Input } from '../ui/input.tsx';

export type Member = NonNullable<Awaited<ReturnType<typeof fetchMonthMembers>>>['members'][number];

/** A Member's row as the form has it now. */
interface Row {
  member: Member;
  /** What the field shows. */
  text: string;
  /** In cents, or `null` while the text isn't an amount. */
  typed: number | null;
  editable: boolean;
}

/** Each row from what was typed. An untouched one follows what is saved. */
export function rowsOf(members: Member[], drafts: Record<string, string>, isOwner: boolean): Row[] {
  return members.map((member) => {
    const draft = drafts[member.id];
    return {
      member,
      text: draft ?? amountText(member.income),
      typed: draft === undefined ? member.income : centsOf(draft.trim()),
      // A row that was typed in stays a field, so that it can still be copied.
      editable: isOwner || member.isSelf || draft !== undefined,
    };
  });
}

export function IncomeRow({
  row,
  colorIndex,
  percentage,
  readOnly,
  onType,
}: {
  row: Row;
  colorIndex: number;
  percentage: number;
  readOnly: boolean;
  onType: (text: string) => void;
}): ReactElement {
  const { member, text, typed, editable } = row;
  return (
    <li className="flex items-center justify-between gap-2 text-sm">
      <span className="flex min-w-0 items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
        <Avatar name={member.name} colorIndex={colorIndex} size="xs" />
        <span className="truncate">{member.name}</span>
        <span className="flex-none text-xs font-semibold text-slate-400 dark:text-slate-500">
          {formatPercentage(percentage)}
        </span>
      </span>
      {editable ? (
        <span className="w-32 flex-none">
          <Input
            type="number"
            inputMode="decimal"
            min="0"
            max={largestAmount}
            step="0.01"
            prefix="€"
            aria-label={`Income for ${member.name}`}
            aria-invalid={typed === null}
            value={text}
            readOnly={readOnly}
            onChange={(event) => {
              onType(event.target.value);
            }}
            className="h-8 font-mono text-xs tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
        </span>
      ) : (
        <span className="flex-none font-mono text-xs tabular-nums">
          {formatMoney(member.income)}
        </span>
      )}
    </li>
  );
}

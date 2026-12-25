// The fields of a new Transfer's form.
import type { ReactElement } from 'react';
import { monthAndYear } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import { firstName } from '../member-names.ts';
import { MonthFieldsSkeleton, Problem } from '../records/record-fields.tsx';
import { AmountField } from '../ui/amount-field.tsx';
import { DateField } from '../ui/date-field.tsx';
import type { TransferChoices, TransferDraft } from './transfer-draft.ts';
import { TransferSide } from './transfer-side.tsx';

/** Who gives and who receives, among those the month of the date counts. */
function Parties({
  choices,
  onChange,
}: {
  choices: TransferChoices;
  onChange: (changed: Partial<TransferDraft>) => void;
}): ReactElement {
  return (
    <>
      <TransferSide
        id="transfer-giver"
        label="From"
        chosen={choices.giver}
        options={choices.givers}
        placeholder="Select giver"
        isFixed={!choices.choosesGiver}
        members={choices.members}
        problem={choices.giverProblem}
        onChange={(giver) => {
          onChange({ giverId: giver.id, giverName: giver.name });
        }}
      />
      <TransferSide
        id="transfer-receiver"
        label="To"
        chosen={choices.receiver}
        options={choices.receivers}
        placeholder="Select receiver"
        isFixed={!choices.choosesReceiver}
        members={choices.members}
        problem={choices.receiverProblem}
        onChange={(receiver) => {
          onChange({ receiverId: receiver.id, receiverName: receiver.name });
        }}
      />
    </>
  );
}

/** How much the giver can still give in the category, in the month of the date. */
function Available({
  choices,
  month,
}: {
  choices: TransferChoices | null;
  month: string;
}): ReactElement | null {
  const { giver, available, category } = choices ?? {};
  if (giver === undefined || available === undefined || category === undefined) {
    return null;
  }
  const name = firstName(giver.name);
  const where = `in ${category.name} in ${monthAndYear(month)}.`;
  return (
    <p className="text-xs text-slate-500 dark:text-slate-400">
      {available === 0
        ? `${name} has nothing to give ${where}`
        : `${name} can give up to ${formatMoney(available)} ${where}`}
    </p>
  );
}

export function TransferFields({
  draft,
  choices,
  isLoading,
  month,
  dates,
  dateProblem,
  pending,
  onChange,
}: {
  draft: TransferDraft;
  /** `null` until the month of the date is loaded. */
  choices: TransferChoices | null;
  /** That month is on its way. */
  isLoading: boolean;
  /** The month of the date. */
  month: string;
  /** The first and the last day a Transfer can have. */
  dates: { min: string | undefined; max: string };
  /** Why nothing can be saved on the chosen date. */
  dateProblem: string | null;
  pending: boolean;
  onChange: (changed: Partial<TransferDraft>) => void;
}): ReactElement {
  return (
    <>
      {choices === null ? (
        isLoading && <MonthFieldsSkeleton />
      ) : (
        <Parties choices={choices} onChange={onChange} />
      )}
      <div className="grid grid-cols-2 items-start gap-4">
        <AmountField
          id="transfer-amount"
          label="Amount (€)"
          isAboveZero
          value={draft.amount}
          pending={pending}
          onChange={(amount) => {
            onChange({ amount });
          }}
        />
        <DateField
          id="transfer-date"
          label="Date"
          value={draft.date}
          {...dates}
          disabled={pending}
          onChange={(date) => {
            onChange({ date });
          }}
        >
          <Problem message={dateProblem ?? choices?.categoryProblem ?? null} />
        </DateField>
      </div>
      <Available choices={choices} month={month} />
    </>
  );
}
